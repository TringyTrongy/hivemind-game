import { DT, CREATURE as C, HUMAN as H, TILE, BACK, clamp, damp } from '../config.js';
import { parseMap, raycast } from './grid.js';
import { makeRng } from './rng.js';
import { makeCreature, stepCreature, creatureSolid, gainLight, hurtCreature } from './creature.js';
import { makeHuman, stepHumans, hearNoise, damageHuman } from './humans.js';
import { makeDoor, makeDevice, makeLamp, makeHazard, stepThings, breakDoor, DEVICE_TYPES } from './things.js';
import { makeProp, stepProps, gatherBoxes, hurtProp } from './props.js';
import { makeMover, stepMovers } from './movers.js';
import { stepBodies } from './bodies.js';
import { stepReach, dropGrab, pickTarget } from './reach.js';
import { stepPowers } from './powers.js';
import { stepMinds, stepThread, takeHost, releaseHost, releaseAll, hostDied } from './threads.js';
import { stepRules, runActions } from './rules.js';
import { saveSim, loadSim } from './snapshot.js';
import { startDive, stepDiver } from './diver.js';
import { Crowd } from './finale.js';
import { makeRov } from './foes.js';
import { witnessed } from './mind.js';

const BUTTONS = ['grab', 'thread', 'surge', 'dim', 'hum', 'use', 'fire', 'shed', 'cycle', 'all', 'release'];
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0 };
const DEAD_FOR = 1.6;        // seconds between dying and the last nest
const SPIRAL = 15;
const MERCY = 5, MERCY_ENDS = 14; // most steps of mercy; this many tiles further on it is over
const NEST_REACH = 1.6, NEST_LEAVE = 5;
const EXTRA_LIGHTS = 2;      // the assist option
const CARRY = 2;             // this many lights more than the deck asks for come along from the last one

export function createSim(def, opts = {}) { return new Sim(def, opts); }

class Sim {
  constructor(def, { seed = 7, profile = {} } = {}) {
    this.level = def; this.rng = makeRng(seed); this.t = 0; this.tick = 0; this.events = []; this.prev = {};
    this.FOREVER = 1e9; // a life span that survives JSON
    this.assist = { noDamage: false, soft: false, slowCrew: false, extraLights: false, ...(profile.assist || {}) };
    this.flags = { ...(profile.flags || {}) };
    this.powers = [...new Set(['reach', 'hum', ...(profile.powers || []), ...(def.unlock || [])])];
    this.stats = { eaten: 0, killed: 0, threaded: 0, spared: 0, deaths: 0, t: 0, memories: [], names: [], ...structuredClone(profile.stats || {}) };
    this.rules = (def.rules || []).map((r) => ({ ...r, done: false, was: false })); this.waiting = [];
    this.control = { mode: 'body', id: null, ids: [], strain: 0 }; this.objective = null; this.goal = null; this.trail = []; this.aimAt = { grab: null, thread: null };
    this.alarm = false; this.engine = true; this.status = 'play'; this.exitTo = null; this.deadFor = 0; this.invulnerable = 0; this.lastNest = null; this.atNest = null; this.flash = 0; this.crowd = null; this.rovs = []; this.peace = 0; this.mercy = 0; this.diedFrom = null; this.people = { x: 0, y: 0 };
    this.buildWorld(def);
    this.creature = { x: this.spawnAt.x, y: this.spawnAt.y, mass: 0, nodes: [], inNarrow: false };
    this.creatureSolid = creatureSolid(this);
    this.creature = makeCreature(this, this.spawnAt.x, this.spawnAt.y, this.massOnArrival(profile.mass || 0));
    this.creature.lights.forEach((l, i) => { l.who = this.stats.names.at(-1 - i) || null; }); // the newest voices are the loudest
    this.camera = { x: this.creature.x, y: this.creature.y, zoom: 1, override: null };
    if (def.playAs) startDive(this, def.playAs);
    this.gatherCrowd();
    this.explore();
    this.run(def.start || []);
    this.checkpoint(true);
  }

  // A feast on one deck must not flatten the next.
  massOnArrival(carried) { const start = this.level.startMass || C.startMass; return Math.min(C.maxMass, clamp(carried, start, start + CARRY) + this.extraLights); }
  // How many lights the colony can hold together so far. It grows from deck to deck; twelve is all there ever is.
  get maxMass() { return Math.min(C.maxMass, (this.level.maxMass || C.maxMass) + this.extraLights); }
  get extraLights() { return this.assist.extraLights ? EXTRA_LIGHTS : 0; }
  get floorMass() { return (this.level.floorMass || C.startMass) + this.extraLights; }

  // The last deck: threads are free and the hosts walk together (finale.js).
  gatherCrowd() { if (this.has('allhands') && !this.crowd) this.crowd = new Crowd(this); }

  // ---- building ----

  buildWorld(def) {
    const { grid, rects } = parseMap(def);
    this.grid = grid; this.map = new Uint8Array(grid.w * grid.h); this.doorCells = new Uint8Array(grid.w * grid.h);
    this.humans = []; this.props = []; this.doors = []; this.devices = []; this.lamps = []; this.hazards = []; this.movers = []; this.nests = []; this.pickups = []; this.shots = []; this.deco = []; this.zones = [];
    this.marks = {}; this.index = new Map(); this.spawnAt = { x: 2, y: 2 };
    this.waters = (def.waters || []).map((w) => ({ ...w, shock: 0 }));
    this.solidAt = (c, r) => grid.at(c, r) === TILE.SOLID || this.doorAt(c, r);
    this.holdable = (c, r) => { if (c < 0 || r < 0 || c >= grid.w || r >= grid.h) return false; const t = grid.at(c, r); return t === TILE.SOLID || t === TILE.PLATFORM || this.doorAt(c, r); };
    this.propSolid = (c, r) => { const t = grid.at(c, r); return t === TILE.SOLID || t === TILE.NARROW || this.doorAt(c, r); };
    this.wallSolid = (c, r) => this.propSolid(c, r);
    this.crewSolid = (c, r) => this.propSolid(c, r);
    this.propSolid.boxes = this.crewSolid.boxes = []; this.wallSolid.boxes = this.movers; this.crewSolid.noPerch = true;
    for (const w of this.waters) this.index.set(w.id, w);
    for (const b of rects) {
      const e = def.legend[b.ch], id = !e.id ? b.ch + b.index : e.id + (b.index || '');
      this.add({ ...e, id, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, bottom: b.y1 });
    }
    for (const e of def.entities || []) this.add({ w: 1, h: 1, bottom: e.y, ...e });
    this.refreshDoors(); gatherBoxes(this);
  }

  add(d) {
    const make = MAKERS[d.type] || (DEVICE_TYPES.has(d.type) ? MAKERS.device : MAKERS.zone), o = make(this, d);
    if (o && o.id) this.index.set(o.id, o);
    for (const m of this.movers) { const to = this.marks[m.to]; if (to) m.b = { x: to.x, y: to.y }; }
    return o;
  }
  addPickup(p) {
    const o = { vx: 0, vy: 0, value: 1, who: null, age: 0, ...p };
    this.pickups.push(o); this.index.set(o.id, o);
    return o;
  }
  // A light that has left the body, or a mind.
  dropLight(x, y, more) { return this.addPickup({ id: 'wisp' + this.tick + '-' + this.pickups.length, kind: 'wisp', x, y, ...more }); }

  spawn(what) {
    const def = typeof what === 'string' ? this.level.legend?.[what] || this.level.spawns?.[what] : what, at = def && (def.at ? this.byId(def.at) : def);
    if (!at || at.x === undefined) return null;
    let bottom = at.y + (def.at ? (at.h || 0) / 2 : 0);
    if (this.propSolid(Math.floor(at.x), Math.floor(bottom - 0.05))) bottom = Math.floor(bottom - 0.05); // the mark sat on the floor line
    return this.add({ w: 1, h: 1, ...def, id: def.id || 's' + this.tick + '-' + this.index.size, x: at.x, y: at.y, bottom });
  }

  // After a load every list holds new objects.
  reindex() {
    this.index.clear();
    for (const list of [this.zones, Object.values(this.marks), this.deco, this.waters, this.humans, this.props, this.doors, this.devices, this.lamps, this.hazards, this.movers, this.nests, this.pickups, this.rovs]) for (const o of list) if (o.id) this.index.set(o.id, o);
    this.wallSolid.boxes = this.creatureSolid.boxes = this.movers;
    gatherBoxes(this);
  }

  byId(id) { return this.index.get(id); }
  emit(type, x, y, more) { this.events.push({ type, x, y, ...more }); }
  noise(x, y, loud, curious) { hearNoise(this, x, y, loud, curious); }
  run(list) { runActions(this, list); }
  has(power) { return this.powers.includes(power); }
  hurtProp(p, amount) { hurtProp(this, p, amount); }

  // ---- space ----

  eachCell(o, act) {
    const g = this.grid;
    for (let r = Math.max(0, Math.floor(o.y - o.h / 2)); r < Math.min(g.h, o.y + o.h / 2); r++) for (let c = Math.max(0, Math.floor(o.x - o.w / 2)); c < Math.min(g.w, o.x + o.w / 2); c++) act(r * g.w + c);
  }
  refreshDoors() {
    this.doorCells.fill(0);
    for (const d of this.doors) if (!d.broken && d.open <= 0.6) this.eachCell(d, (k) => { this.doorCells[k] = 1; });
  }
  doorAt(c, r) { return c >= 0 && r >= 0 && c < this.grid.w && r < this.grid.h && this.doorCells[r * this.grid.w + c] === 1; }
  doorOf(c, r) { return this.doors.find((d) => !d.broken && Math.abs(c + 0.5 - d.x) < d.w / 2 && Math.abs(r + 0.5 - d.y) < d.h / 2) || null; }
  doorOccupied(d) {
    const inside = (x, y, p) => Math.abs(x - d.x) < d.w / 2 + p && Math.abs(y - d.y) < d.h / 2 + p, cr = this.creature;
    return inside(cr.x, cr.y, 0.45) || cr.nodes.some((n) => inside(n.x, n.y, 0.1)) || this.humans.some((h) => !h.gone && inside(h.x, h.y - h.h / 2, 0.35)) || this.props.some((p) => !p.broken && inside(p.x, p.y, 0.3));
  }
  moverAt(c, r) { return this.movers.some((m) => Math.abs(c + 0.5 - m.x) < m.w / 2 && Math.abs(r + 0.5 - m.y) < m.h / 2); }
  // For people, a door they may open is no obstacle to planning; to the body it is until it slides.
  personBlocked(h, c, r) {
    const t = this.grid.at(c, r);
    if (t === TILE.SOLID || t === TILE.NARROW) return true;
    if (!this.doorAt(c, r)) return false;
    const d = this.doorOf(c, r);
    return !d || d.locked || !(d.kind === 'slide' || (d.kind === 'clear' && h.clear.includes(d.color)));
  }
  // Crates are in the way of everybody; hosts can stand on them, and the crew squeezes past one after a moment (props.js).
  personSolidFor(h) { return h.past ? this.wallSolid : h.host ? this.propSolid : this.crewSolid; }
  waterAt(x, y) { return this.waters.find((w) => x > w.x0 && x < w.x1 && y > w.level && y < w.y1) || null; }
  blocked(x0, y0, x1, y1) { return !!raycast(this.solidAt, x0, y0, x1, y1); }

  // ---- seeing ----

  inBeam(l, x, y) {
    const dx = x - l.x, dy = y - l.y, d = Math.hypot(dx, dy);
    if (d > l.r) return false;
    if (l.cone < Math.PI) { const a = Math.atan2(dy, dx) - l.aim; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > l.cone) return false; }
    const skip = d > 0.3 ? 0.3 / d : 0; // lamps sit on walls: start a little way out
    return !this.blocked(l.x + dx * skip, l.y + dy * skip, x, y);
  }
  // Warm light arriving at a point, 0..1. Cold (taken) lamps show nobody anything.
  lightAt(x, y) {
    let v = 0;
    for (const l of this.lamps) {
      if (l.level <= 0.2 || l.taken >= 0.5) continue;
      const here = 1 - Math.hypot(x - l.x, y - l.y) / l.r;
      if (here > v && this.inBeam(l, x, y)) v = here;
    }
    return clamp(v * 1.6, 0, 1);
  }
  underSky() { return this.grid.backAt(Math.floor(this.creature.x), Math.floor(this.creature.y)) === BACK.SKY; }
  // How well the body shows: light, lightning and movement, taken away again by dimming. Worked out once per tick.
  exposure() {
    if (this.exposedAt === this.tick) return this.exposed;
    const cr = this.creature;
    this.exposedAt = this.tick;
    this.exposed = clamp(this.lightAt(cr.x, cr.y) + Math.min(0.35, cr.speed * 0.03) + (this.flash > 0.3 && this.underSky() ? 1 : 0), 0, 1) * (1 - 0.95 * cr.dim) + (cr.dim > 0.5 && cr.speed > 6 ? 0.25 : 0);
    return this.exposed;
  }
  canSee(h, x, y, light, wide = false) {
    const ex = h.x, ey = h.y - h.h * 0.85, dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy), ahead = Math.sign(dx) === h.face, slope = Math.abs(Math.atan2(dy, Math.abs(dx)));
    const lamp = h.lampOn && ahead && slope < 0.5 && this.creature.dim <= 0.5 ? 0.8 : 0;
    if (d > H.sightDark + (H.sightLit - H.sightDark) * Math.max(light, lamp)) return false;
    if (!wide && d > 1.4 && (!ahead || slope > H.fov)) return false;
    return !this.blocked(ex, ey, x, y);
  }
  // Something violent happened to `victim`: anyone who can see it knows.
  witness(victim) { witnessed(this, victim); }

  // ---- minds ----

  hosts() { return this.humans.filter((h) => h.host); }
  maxThreads() { return this.has('allhands') ? 99 : this.has('chorus') ? 3 : 1; }
  isDriven(h) { return h.host && !this.control.rov && (this.control.mode === 'all' || (this.control.mode === 'host' && this.control.id === h.id)); }
  takeHost(h) { takeHost(this, h); }
  releaseHost(h, how) { releaseHost(this, h, how); }
  releaseAll() { releaseAll(this); }
  hostDied(h) { hostDied(this, h); }
  // The body is dying: open every hand.
  letGoOfAll() { dropGrab(this); const meal = this.byId(this.creature.eating?.id); this.creature.eating = null; if (meal && !meal.gone) { meal.held = meal.thrown = true; meal.flight = 0; } releaseAll(this, 'lost'); }

  // ---- fire, called by the crew ----

  flame(x, y, aim, len, from) {
    this.emit('flame_on', x, y, { a: aim, len, from });
    const inCone = (px, py) => { const d = Math.hypot(px - x, py - y), a = Math.atan2(py - y, px - x) - aim; return d < len && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45 && !this.blocked(x, y, px, py); };
    if (this.byId(from)?.host !== true && inCone(this.creature.x, this.creature.y)) hurtCreature(this, 0.12, 'fire', Math.cos(aim) * 0.4, Math.sin(aim) * 0.4);
    for (const h of this.humans) if (h.id !== from && h.alive && !h.gone && inCone(h.x, h.y - 0.9)) damageHuman(this, h, 0.3, 'fire');
    for (const d of this.doors) if (d.kind === 'plank' && !d.broken && Math.hypot(d.x - x, d.y - y) < len) breakDoor(this, d);
    for (const p of this.props) if (p.burst && !p.broken && inCone(p.x, p.y)) hurtProp(this, p, 1);
  }

  // ---- memory of the world ----

  explore() {
    const g = this.grid, cr = this.creature, look = (c, r) => { if (c >= 0 && r >= 0 && c < g.w && r < g.h) this.map[r * g.w + c] = 1; return this.solidAt(c, r); };
    for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2; raycast(look, cr.x, cr.y, cr.x + Math.cos(a) * 13, cr.y + Math.sin(a) * 9); }
  }
  // A nest heals to the floor of the deck every time, and remembers each visit as long as nobody is hunting.
  stepNests() {
    const cr = this.creature, at = this.atNest, fed = this.nests.find((o) => o.id === this.fedBy);
    if (!fed || Math.hypot(cr.x - fed.x, cr.y - fed.y) > NEST_LEAVE) this.fedBy = null;
    if (at && Math.hypot(cr.x - at.x, cr.y - at.y) > NEST_LEAVE) this.atNest = null;
    if (!cr.alive || this.control.mode !== 'body') return;
    const n = this.nests.find((o) => Math.hypot(cr.x - o.x, cr.y - o.y) < NEST_REACH);
    if (!n) return;
    const hungry = this.fedBy !== n.id; this.fedBy = n.id; // once a visit, and shed lights come home first
    if (hungry) for (let k = this.floorMass - cr.mass - cr.spent; k > 0; k--) { const i = this.pickups.findIndex((p) => p.kind === 'egg' && p.light); if (i >= 0) this.pickups.splice(i, 1); gainLight(this, 1, null); }
    if (!n.on) { n.on = true; this.emit('nest_wake', n.x, n.y, { id: n.id }); }
    if (this.atNest?.id === n.id || (this.lastNest === n.id && cr.seen > 0.2)) return;
    this.atNest = { id: n.id, x: n.x, y: n.y }; this.lastNest = n.id;
    this.checkpoint();
  }
  save() { return saveSim(this); }
  load(data) { if (data !== this.saved) this.savedAtNest = null; loadSim(this, data); } // a save from outside: the nests of this run are not its own
  checkpoint(quiet, at = null) {
    this.saved = this.save(); this.again = 0;
    const from = this.diedFrom;
    if (from && Math.hypot(this.creature.x - from.x, this.creature.y - from.y) > MERCY_ENDS) { this.mercy = 0; this.diedFrom = null; }
    if (at) Object.assign(this.saved.creature, { x: at.x, y: at.y });
    if (quiet || this.atNest) this.savedAtNest = this.saved;
    if (!quiet) this.emit('checkpoint', this.creature.x, this.creature.y);
  }
  // Whoever keeps dying on the same stretch meets a crew that is slower to aim, a little more each time (`ease` in humans.js).
  // Dying three times within moments of waking up means that it is a bad place to wake up in: then back to the last nest.
  respawn() {
    this.again = this.t - this.saved.t < SPIRAL ? (this.again || 0) + 1 : 0;
    if (this.again >= 3 && this.savedAtNest) { this.saved = this.savedAtNest; this.again = 0; }
    if (this.diedFrom) this.mercy = Math.min(MERCY, this.mercy + 1);
    this.load(this.saved); this.diedFrom = { x: this.creature.x, y: this.creature.y }; this.emit('respawn', this.creature.x, this.creature.y);
  }

  // ---- one tick ----

  step(input = IDLE) {
    this.events = [];
    if (this.status === 'exit') return;
    this.tick++; this.t += DT; this.stats.t += DT; this.invulnerable = Math.max(0, this.invulnerable - DT);
    const pressed = {};
    for (const b of BUTTONS) { pressed[b] = !!input[b] && !this.prev[b]; this.prev[b] = !!input[b]; }
    if (this.status === 'dead') return this.stepDeath();
    this.creature.seen = Math.max(0, this.creature.seen - DT * 0.5);
    if (Number.isFinite(input.ax + input.ay)) { this.creature.ax = input.ax; this.creature.ay = input.ay; }
    this.flash = Math.max(0, this.flash - DT * 1.4); // lightning, see the `thunder` action
    gatherBoxes(this);
    if (this.crowd) input = this.crowd.step(input, pressed);
    if (this.playAs) stepDiver(this, input, pressed); else this.stepBody(input, pressed);
    this.stepWorld(input);
    stepRules(this, DT);
    this.checkExits();
    if (this.tick % 10 === 0) this.explore();
    if (this.tick % 4 === 0) this.lookAround(input);
    if (this.tick % 6 === 0) this.framePeople();
    this.aimCamera(input);
  }
  stepBody(input, pressed) {
    stepMinds(this, input, pressed);
    stepReach(this, input, pressed);
    stepPowers(this, input, pressed);
    stepThread(this, input, pressed);
    stepCreature(this, input);
    this.stepNests();
  }
  stepWorld(input) {
    stepHumans(this, input); stepBodies(this); stepProps(this); stepMovers(this); stepThings(this);
  }
  stepDeath() {
    this.deadFor += DT;
    this.stepWorld(IDLE);
    if (this.deadFor > DEAD_FOR) this.respawn();
  }
  checkExits() {
    const cr = this.creature;
    if (!cr.alive || this.control.mode !== 'body') return;
    const z = this.zones.find((o) => o.type === 'exit' && Math.abs(cr.x - o.x) < o.w / 2 + 0.3 && Math.abs(cr.y - o.y) < o.h / 2 + 0.3);
    if (z) this.run([['exit', z.to]]);
  }
  // What the two tendril verbs would take right now, for highlights.
  lookAround(input) {
    const at = (t) => t && { kind: t.kind, id: t.o.id, x: t.x, y: t.y }, idle = this.control.mode !== 'body' || !this.creature.alive || input.ax === undefined;
    this.aimAt = { grab: idle || this.creature.grab ? null : at(pickTarget(this, input.ax, input.ay)), thread: idle || !this.has('thread') ? null : at(pickTarget(this, input.ax, input.ay, true)) };
  }

  // Which way the people in sight are, so that the picture shows them and not the ceiling.
  framePeople() {
    const cr = this.creature, at = this.people;
    let n = 0, x = 0, y = 0;
    if (cr.alive && this.control.mode === 'body' && !this.crowd) for (const h of this.humans) {
      if (!h.alive || h.gone || Math.hypot(h.x - cr.x, h.y - 1 - cr.y) > 10 || this.blocked(cr.x, cr.y, h.x, h.y - 1)) continue;
      n++; x += h.x; y += h.y - 0.9;
    }
    at.x = n ? clamp((x / n - cr.x) * 0.35, -3, 3) : 0; at.y = n ? clamp((y / n - cr.y) * 0.35, -2.5, 2.5) : 0;
  }
  aimCamera(input) {
    const cam = this.camera, k = damp(cam.override ? 3 : 7, DT);
    let { x, y, zoom } = this.cameraWish();
    if (this.crowd && !cam.override) zoom *= this.crowd.zoom(this.control.mode);
    cam.meal = this.creature.eating ? 0.4 : Math.max(0, (cam.meal || 0) - DT); // closer for a meal, and a moment longer
    if (cam.meal > 0 && !cam.override) zoom *= 1.22;
    if (input.ax !== undefined && !cam.override) { x += clamp((input.ax - x) * 0.12, -2, 2); y += clamp((input.ay - y) * 0.12, -1.2, 1.2); }
    if (cam.override && (cam.override.t -= DT) <= 0) cam.override = null;
    cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k; cam.zoom += (zoom - cam.zoom) * damp(cam.meal > 0 ? 8 : 3, DT);
  }
  cameraWish() {
    const cr = this.creature, { mode, id, rov } = this.control, hosts = mode === 'all' ? this.hosts() : mode === 'host' ? [this.byId(id)] : [], eye = rov && this.byId(rov);
    if (this.camera.override) return this.camera.override;
    if (eye) return { x: eye.x, y: eye.y, zoom: 1 };
    if (!hosts.length) return { x: cr.x + cr.vx * 0.16 + this.people.x, y: cr.y + cr.vy * 0.1 + this.people.y, zoom: 1 - Math.max(0, cr.mass - 4) * 0.018 };
    return { x: hosts.reduce((a, h) => a + h.x, 0) / hosts.length, y: hosts.reduce((a, h) => a + h.y - 1.2, 0) / hosts.length, zoom: mode === 'all' ? 0.85 : 1 };
  }
}

const listed = (key, make) => (sim, d) => { const o = make(d, sim); sim[key].push(o); return o; };
const standing = (d) => d.bottom ?? d.y;

const MAKERS = {
  human: listed('humans', (d, sim) => makeHuman(sim, { ...d, y: standing(d) })),
  prop: listed('props', (d) => { const o = makeProp(d); o.y = standing(d) - o.h / 2; return o; }),
  door: listed('doors', makeDoor),
  device: listed('devices', makeDevice),
  lamp: listed('lamps', makeLamp),
  steam: listed('hazards', makeHazard), flame: listed('hazards', makeHazard), spark: listed('hazards', makeHazard),
  mover: listed('movers', makeMover),
  nest: listed('nests', (d) => ({ id: d.id, x: d.x, y: d.y, r: d.r || 13, awake: 0, on: false })), // r: how far its light spreads
  rov: listed('rovs', (d, sim) => makeRov(sim, d)),
  deco: listed('deco', (d) => ({ ...d })),
  zone: listed('zones', (d) => ({ ...d })),
  egg: (sim, d) => sim.addPickup({ id: d.id, kind: 'egg', x: d.x, y: d.y, ttl: sim.FOREVER }),
  memory: (sim, d) => sim.addPickup({ id: d.id, kind: 'memory', x: d.x, y: d.y, ttl: sim.FOREVER, key: d.key }),
  mark: (sim, d) => { const o = { ...d }; sim.marks[d.id] = o; return o; },
  spawn: (sim, d) => { sim.spawnAt = { x: d.x, y: d.y }; return null; },
};
