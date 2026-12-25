import { DT, CREATURE as C, HUMAN as H, TILE, BACK, clamp, damp } from '../config.js';
import { parseMap, raycast } from './grid.js';
import { makeRng } from './rng.js';
import { makeCreature, stepCreature, creatureSolid, setMass, gainLight } from './creature.js';
import { makeHuman, stepHumans, hearNoise, orderGoto } from './humans.js';
import { makeProp, makeDoor, makeDevice, makeLamp, makeHazard, stepThings, useDevice, breakDoor, DEVICE_TYPES } from './things.js';
import { stepReach } from './reach.js';
import { stepRules, runActions } from './rules.js';
import { startDive, stepDiver } from './diver.js';
import { makeRov } from './foes.js';
import { Crowd } from './finale.js';
import { hurtCreature } from './creature.js';
import { damageHuman } from './humans.js';

const BUTTONS = ['grab', 'thread', 'surge', 'dim', 'hum', 'use', 'fire', 'shed', 'cycle', 'all', 'release'];
const IDLE = { mx: 0, my: 0, ax: 0, ay: 0 };

export function createSim(def, opts = {}) { return new Sim(def, opts); }

class Sim {
  constructor(def, { seed = 7, profile = {} } = {}) {
    this.level = def; this.rng = makeRng(seed); this.t = 0; this.tick = 0; this.events = [];
    const { grid, rects } = parseMap(def);
    this.grid = grid; this.map = new Uint8Array(grid.w * grid.h); this.doorCells = new Uint8Array(grid.w * grid.h);
    this.humans = []; this.props = []; this.doors = []; this.devices = []; this.lamps = []; this.hazards = []; this.movers = []; this.nests = []; this.pickups = []; this.shots = []; this.rovs = []; this.deco = []; this.zones = [];
    this.waters = (def.waters || []).map((w) => ({ ...w })); this.marks = {}; this.index = new Map(); this.flags = { ...(profile.flags || {}) }; this.rules = (def.rules || []).map((r) => ({ ...r, done: false, was: false })); this.waiting = [];
    this.powers = [...new Set(['reach', 'hum', ...(profile.powers || []), ...(def.unlock || [])])];
    this.assist = { noDamage: false, soft: false, ...(profile.assist || {}) };
    this.stats = { eaten: 0, killed: 0, threaded: 0, spared: 0, deaths: 0, t: 0, memories: [], names: [], ...(profile.stats || {}) };
    this.control = { mode: 'body', id: null, ids: [] }; this.objective = null; this.alarm = false; this.engine = true; this.status = 'play'; this.exitTo = null; this.invulnerable = 0; this.prev = {}; this.spawnAt = { x: 2, y: 2 };
    this.solidAt = (c, r) => grid.at(c, r) === TILE.SOLID || this.doorAt(c, r);
    this.propSolid = (c, r) => { const t = grid.at(c, r); return t === TILE.SOLID || t === TILE.NARROW || this.doorAt(c, r) || this.moverAt(c, r); };
    for (const w of this.waters) this.index.set(w.id, w);
    for (const b of rects) this.add({ ...def.legend[b.ch], id: def.legend[b.ch].id && b.index === 0 ? def.legend[b.ch].id : (def.legend[b.ch].id || b.ch) + b.index, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, bottom: b.y1 });
    for (const e of def.entities || []) this.add({ w: 1, h: 1, bottom: e.y, ...e });
    for (const m of this.movers) { const to = this.marks[m.to]; m.b = to ? { x: to.x, y: to.y } : { ...m.a }; }
    this.refreshDoors();
    this.creatureSolid = creatureSolid(this);
    this.creature = makeCreature(this, this.spawnAt.x, this.spawnAt.y, Math.max(profile.mass || 0, def.startMass || C.startMass));
    this.creatureSolid = creatureSolid(this);
    this.camera = { x: this.creature.x, y: this.creature.y, zoom: 1, override: null };
    if (def.playAs) startDive(this, def.playAs);
    this.crowd = this.has('allhands') ? new Crowd(this) : null; // the last deck: threads are free and the hosts walk together
    this.explore();
    this.run(def.start || []);
    this.checkpoint(true);
  }

  add(d) {
    let o = null;
    if (d.type === 'human') { o = makeHuman(this, { ...d, y: d.bottom ?? d.y }); this.humans.push(o); }
    else if (d.type === 'prop') { o = makeProp(d); o.y = (d.bottom ?? d.y) - o.h / 2; this.props.push(o); }
    else if (d.type === 'door') { o = makeDoor(d); this.doors.push(o); }
    else if (DEVICE_TYPES.has(d.type)) { o = makeDevice(d); this.devices.push(o); }
    else if (d.type === 'lamp') { o = makeLamp(d); this.lamps.push(o); }
    else if (d.type === 'steam' || d.type === 'flame' || d.type === 'spark') { o = makeHazard(d); this.hazards.push(o); }
    else if (d.type === 'mover') { o = { ...d, a: { x: d.x, y: d.y }, vx: 0, vy: 0, on: !!d.auto, toB: !!d.auto, speed: d.speed || 2.5 }; this.movers.push(o); }
    else if (d.type === 'nest') { o = { id: d.id, x: d.x, y: d.y, awake: 0, on: false }; this.nests.push(o); }
    else if (d.type === 'memory' || d.type === 'egg') { o = { id: d.id, kind: d.type, x: d.x, y: d.y, vx: 0, vy: 0, ttl: Infinity, value: 1, key: d.key }; this.pickups.push(o); }
    else if (d.type === 'rov') { o = makeRov(this, d); this.rovs.push(o); }
    else if (d.type === 'spawn') { this.spawnAt = { x: d.x, y: d.y }; return null; }
    else if (d.type === 'deco') { o = { ...d }; this.deco.push(o); }
    else { o = { ...d }; if (d.type === 'mark') this.marks[d.id] = o; else this.zones.push(o); }
    if (o && o.id) this.index.set(o.id, o);
    return o;
  }

  spawn(what) {
    const def = typeof what === 'string' ? this.level.legend[what] || this.level.spawns?.[what] : what;
    if (!def) return;
    const m = def.at ? this.byId(def.at) : def;
    this.add({ w: 1, h: 1, ...def, id: def.id || 's' + this.tick + this.humans.length, x: m.x, y: m.y, bottom: m.y + (m.h || 0) / 2 });
  }

  byId(id) { return this.index.get(id); }
  emit(type, x, y, more) { this.events.push({ type, x, y, ...more }); }
  noise(x, y, loud) { hearNoise(this, x, y, loud); }
  run(list) { runActions(this, list); }
  has(power) { return this.powers.includes(power); }

  // ---- space ----
  doorAt(c, r) { return c >= 0 && r >= 0 && c < this.grid.w && r < this.grid.h && this.doorCells[r * this.grid.w + c] === 1; }
  moverAt(c, r) { return this.movers.some((m) => c + 0.5 > m.x - m.w / 2 && c + 0.5 < m.x + m.w / 2 && r + 0.5 > m.y - m.h / 2 && r + 0.5 < m.y + m.h / 2); }
  refreshDoors() {
    this.doorCells.fill(0);
    for (const d of this.doors) {
      if (d.broken || d.open > 0.6) continue;
      for (let r = Math.floor(d.y - d.h / 2); r < d.y + d.h / 2; r++) for (let c = Math.floor(d.x - d.w / 2); c < d.x + d.w / 2; c++) if (c >= 0 && r >= 0 && c < this.grid.w && r < this.grid.h) this.doorCells[r * this.grid.w + c] = 1;
    }
  }
  doorOccupied(d) {
    const inside = (x, y, p) => Math.abs(x - d.x) < d.w / 2 + p && Math.abs(y - d.y) < d.h / 2 + p, cr = this.creature;
    return inside(cr.x, cr.y, 0.45) || this.humans.some((h) => !h.gone && inside(h.x, h.y - h.h / 2, 0.35)) || this.props.some((p) => !p.broken && inside(p.x, p.y, 0.3));
  }
  // For people, a door they may open is not an obstacle to planning; to the body it is until it slides.
  personBlocked(h, c, r) {
    const t = this.grid.at(c, r);
    if (t === TILE.SOLID || t === TILE.NARROW) return true;
    if (!this.doorAt(c, r)) return false;
    const d = this.doors.find((q) => !q.broken && Math.abs(c + 0.5 - q.x) < q.w / 2 && Math.abs(r + 0.5 - q.y) < q.h / 2);
    return !d || d.locked || !(d.kind === 'slide' || (d.kind === 'clear' && h.clear.includes(d.color)));
  }
  personSolidFor() { return this.propSolid; }
  waterAt(x, y) { return this.waters.find((w) => x > w.x0 && x < w.x1 && y > w.level && y < w.y1) || null; }
  blocked(x0, y0, x1, y1) { return !!raycast(this.solidAt, x0, y0, x1, y1); }

  // ---- seeing ----
  inBeam(l, x, y) {
    const dx = x - l.x, dy = y - l.y, d = Math.hypot(dx, dy);
    if (d > l.r) return false;
    if (l.cone < Math.PI) { const a = Math.atan2(dy, dx) - l.aim; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > l.cone) return false; }
    return !this.blocked(l.x + (d > 0.3 ? (dx / d) * 0.3 : 0), l.y + (d > 0.3 ? (dy / d) * 0.3 : 0), x, y);
  }
  lightAt(x, y) {
    let v = 0;
    for (const l of this.lamps) if (l.level > 0.2 && l.taken < 0.5 && this.inBeam(l, x, y)) v = Math.max(v, 1 - Math.hypot(x - l.x, y - l.y) / l.r);
    return clamp(v * 1.6, 0, 1);
  }
  exposure() { if (this._expTick !== this.tick) { this._expTick = this.tick; this._exp = clamp(this.lightAt(this.creature.x, this.creature.y) + Math.min(0.35, this.creature.speed * 0.03) + (this.flash > 0.3 && this.underSky() ? 1 : 0), 0, 1) * (1 - this.creature.dim); } return this._exp; }
  underSky() { return this.grid.backAt(Math.floor(this.creature.x), Math.floor(this.creature.y)) === BACK.SKY; }
  canSee(h, x, y, light, wide = false) {
    const ex = h.x, ey = h.y - h.h * 0.85, dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy);
    const lamp = h.lampOn && Math.sign(dx) === h.face && Math.abs(Math.atan2(dy, Math.abs(dx))) < 0.5 ? 0.8 : 0;
    const range = H.sightDark + (H.sightLit - H.sightDark) * Math.max(light, this.creature.dim > 0.5 ? 0 : lamp);
    if (d > range) return false;
    if (!wide && d > 1.4 && (Math.sign(dx) !== h.face || Math.abs(Math.atan2(dy, Math.abs(dx))) > H.fov)) return false;
    return !this.blocked(ex, ey, x, y);
  }
  // Something violent happened to `victim`: anyone who can see it knows.
  witness(victim) {
    for (const h of this.humans) if (h !== victim && h.alive && !h.host && !h.gone && this.canSee(h, victim.x, victim.y - 1, 0.9)) { h.alert = 1; h.fear = 1; h.lastSeen = { x: this.creature.x, y: this.creature.y }; if (!h.weapon) { h.state = 'flee'; h.path = null; h.timer = 6; } else { h.state = 'attack'; h.path = null; h.timer = 3; } }
  }

  // ---- minds ----
  hosts() { return this.humans.filter((h) => h.host); }
  maxThreads() { return this.has('allhands') ? 99 : this.has('chorus') ? 3 : 1; }
  isDriven(h) { return !this.control.rov && (this.control.mode === 'all' || (this.control.mode === 'host' && this.control.id === h.id)); }
  takeHost(h) {
    h.host = true; h.threaded = true; h.state = 'host'; h.path = null; h.stun = 0; h.pose = 'stand'; h.known = 0; h.job = 'idle'; h.climbing = 0;
    h.lent = this.crowd ? 0 : 1; this.stats.threaded++;
    if (h.lent) { setMass(this, this.creature, this.creature.mass - 1); this.creature.spent++; }
    this.control = { mode: this.crowd ? 'body' : 'host', id: this.crowd ? null : h.id, ids: this.hosts().map((o) => o.id) };
    if (this.crowd) this.crowd.took(h);
    this.emit('thread_in', h.x, h.y - 1.5, { id: h.id, who: h.name, kind: h.kind, voice: h.voice });
  }
  releaseHost(h, died = false) {
    if (!h.host) return;
    h.host = false; this.creature.spent = Math.max(0, this.creature.spent - h.lent);
    if (!died) { h.state = 'dazed'; h.stun = 2.2; h.fear = 0.6; if (h.lent) gainLight(this, 1, null); this.stats.spared++; setTimeout0(h); }
    const ids = this.hosts().map((o) => o.id);
    this.control = this.control.id === h.id || !ids.length ? { mode: 'body', id: null, ids } : { ...this.control, ids };
    this.emit('thread_out', h.x, h.y - 1.5, { id: h.id });
    if (this.crowd) this.crowd.gave(h, died);
  }
  releaseAll() { for (const h of this.hosts()) this.releaseHost(h); }
  hostDied(h) {
    if (h.lent) this.pickups.push({ id: 'w' + this.tick, kind: 'wisp', x: h.x, y: h.y - 1, vx: 0, vy: -2, ttl: 14, value: 1, who: null });
    this.emit('host_die', h.x, h.y - 1, { id: h.id }); this.releaseHost(h, true);
  }
  stepMinds(input, pressed) {
    const ctl = this.control, ids = this.hosts().map((h) => h.id);
    if (pressed.cycle && ids.length) { const order = [null, ...ids], next = order[(order.indexOf(ctl.mode === 'body' ? null : ctl.id) + 1) % order.length]; this.control = { mode: next ? 'host' : 'body', id: next, ids }; }
    if (pressed.all && ids.length > 1) this.control = { ...this.control, mode: ctl.mode === 'all' ? 'host' : 'all', id: ctl.id || ids[0], ids };
    if (pressed.release && ctl.rov) ctl.rov = null; // from the ROV back to its operator
    else if (pressed.release && ctl.mode !== 'body') { if (ctl.mode === 'all') this.releaseAll(); else this.releaseHost(this.byId(ctl.id)); }
    for (const h of this.hosts()) {
      if (!this.crowd && Math.hypot(h.x - this.creature.x, h.y - this.creature.y) > C.threadLeash) { this.releaseHost(h); continue; }
      if (pressed.use && this.isDriven(h)) this.hostUse(h);
    }
  }
  hostUse(h) {
    let best = null, bd = 1.6;
    for (const d of this.devices) { const q = Math.hypot(Math.max(0, Math.abs(d.x - h.x) - d.w / 2), Math.max(0, Math.abs(d.y - (h.y - 0.9)) - d.h / 2)); if (q < bd) { bd = q; best = d; } }
    if (best) return useDevice(this, best, h);
    this.emit('call', h.x, h.y - 1.6, { id: h.id });
    for (const o of this.humans) if (o !== h && o.alive && !o.host && !o.held && o.state !== 'attack' && o.state !== 'flee' && Math.hypot(o.x - h.x, o.y - h.y) < 13) { orderGoto(this, o, h.x + h.face, h.y, 'called'); o.timer = 3; }
    return false;
  }

  melee(h, aim) {
    for (const o of this.humans) if (o !== h && o.alive && !o.gone && Math.hypot(o.x - h.x, o.y - h.y) < 1.5 && Math.sign(o.x - h.x) === (Math.cos(aim) < 0 ? -1 : 1)) { damageHuman(this, o, h.weapon === 'claw' ? 3 : 0.8, 'melee'); h.known = 1; }
    if (!h.host && Math.hypot(this.creature.x - h.x, this.creature.y - h.y + 1) < 1.9) hurtCreature(this, 1, 'claw', Math.cos(aim) * 4, 0);
    this.emit('hit', h.x + Math.cos(aim), h.y - 1, { what: 'swing' });
  }
  flame(x, y, aim, len, from) {
    this.emit('flame_on', x, y, { a: aim, len, from });
    const inCone = (px, py) => { const d = Math.hypot(px - x, py - y), a = Math.atan2(py - y, px - x) - aim; return d < len && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45 && !this.blocked(x, y, px, py); };
    if (inCone(this.creature.x, this.creature.y)) hurtCreature(this, 0.12, 'fire', Math.cos(aim), Math.sin(aim));
    for (const h of this.humans) if (h.id !== from && h.alive && !h.gone && inCone(h.x, h.y - 0.9)) damageHuman(this, h, 0.3, 'fire');
    for (const d of this.doors) if (d.kind === 'plank' && !d.broken && Math.hypot(d.x - x, d.y - y) < len) breakDoor(this, d);
  }

  // ---- memory of the world ----
  explore() {
    const g = this.grid, R = 13, c0 = Math.floor(this.creature.x), r0 = Math.floor(this.creature.y);
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2, hit = raycast((c, r) => { if (c >= 0 && r >= 0 && c < g.w && r < g.h) this.map[r * g.w + c] = 1; return this.solidAt(c, r); }, this.creature.x, this.creature.y, c0 + Math.cos(a) * R, r0 + Math.sin(a) * R * 0.7);
      if (hit && hit.c >= 0 && hit.r >= 0 && hit.c < g.w && hit.r < g.h) this.map[hit.r * g.w + hit.c] = 1;
    }
  }
  stepNests() {
    const cr = this.creature;
    for (const n of this.nests) if (cr.alive && this.control.mode === 'body' && Math.hypot(cr.x - n.x, cr.y - n.y) < 1.5) {
      const floor = this.level.floorMass || C.startMass;
      if (cr.mass + cr.spent < floor) gainLight(this, floor - cr.mass - cr.spent, null);
      if (!n.on) { n.on = true; this.emit('nest_wake', n.x, n.y, { id: n.id }); }
      if (this.lastNest !== n.id) { this.lastNest = n.id; this.checkpoint(); }
    }
  }
  save() {
    const { x, y, mass, spent, lights } = this.creature, plain = (list) => structuredClone(list.map((o) => ({ ...o, do: undefined, undo: undefined })));
    return { t: this.t, creature: { x, y, mass: mass + spent, lights: structuredClone(lights) }, humans: plain(this.humans), props: plain(this.props), doors: plain(this.doors), devices: plain(this.devices), lamps: plain(this.lamps), hazards: plain(this.hazards), movers: plain(this.movers), nests: plain(this.nests), rovs: plain(this.rovs), waters: plain(this.waters), pickups: plain(this.pickups.filter((p) => p.kind !== 'wisp')), flags: { ...this.flags }, rules: this.rules.map((r) => [r.done, r.was]), waiting: structuredClone(this.waiting), powers: [...this.powers], objective: this.objective, stats: structuredClone(this.stats), alarm: this.alarm, engine: this.engine, map: this.map.slice(), lastNest: this.lastNest, rng: this.rng.state() };
  }
  load(s) {
    s = structuredClone(s);
    const actions = new Map(this.devices.map((d) => [d.id, [d.do, d.undo]]));
    for (const k of ['humans', 'props', 'doors', 'devices', 'lamps', 'hazards', 'movers', 'nests', 'rovs', 'waters', 'pickups']) { this[k] = s[k]; for (const o of s[k]) this.index.set(o.id, o); }
    for (const d of this.devices) [d.do, d.undo] = actions.get(d.id) || [[], null];
    for (const h of this.humans) { h.held = false; if (this.crowd && h.host) continue; h.host = false; if (h.state === 'host') h.state = 'idle'; }
    for (const p of this.props) p.held = false;
    this.flags = s.flags; s.rules.forEach(([d, w], i) => { if (this.rules[i]) { this.rules[i].done = d; this.rules[i].was = w; } });
    const deaths = this.stats.deaths;
    this.waiting = s.waiting; this.powers = s.powers; this.objective = s.objective; this.stats = { ...s.stats, deaths }; this.alarm = s.alarm; this.engine = s.engine; this.map = s.map; this.lastNest = s.lastNest; this.t = s.t; this.shots = [];
    this.creature = makeCreature(this, s.creature.x, s.creature.y, s.creature.mass); this.creature.lights = s.creature.lights;
    const floor = this.level.floorMass || C.startMass;
    if (this.creature.mass < floor) setMass(this, this.creature, floor);
    this.control = { mode: 'body', id: null, ids: [] }; this.status = 'play'; this.invulnerable = 1.5; this.refreshDoors(); this.camera.override = null;
    if (this.level.playAs) startDive(this, this.level.playAs);
  }
  checkpoint(quiet) { this.saved = this.save(); if (!quiet) this.emit('checkpoint', this.creature.x, this.creature.y); }
  respawn() { this.load(this.saved); this.emit('respawn', this.creature.x, this.creature.y); }

  // ---- one tick ----
  step(input = IDLE) {
    this.events = [];
    if (this.status === 'exit') return;
    this.tick++; this.t += DT; this.stats.t += DT; this.invulnerable = Math.max(0, this.invulnerable - DT);
    const pressed = {};
    for (const b of BUTTONS) { pressed[b] = !!input[b] && !this.prev[b]; this.prev[b] = !!input[b]; }
    if (this.status === 'dead') { this.deadFor += DT; stepThings(this); if (this.deadFor > 1.6) this.respawn(); return; }
    this.creature.seen = Math.max(0, this.creature.seen - DT * 0.5);
    this.flash = Math.max(0, (this.flash || 0) - DT * 1.4); // lightning, see the `thunder` action
    if (this.crowd) input = this.crowd.step(input, pressed);
    if (this.playAs) stepDiver(this, input, pressed);
    else { this.stepMinds(input, pressed); stepReach(this, input, pressed); stepCreature(this, input); }
    stepHumans(this, input);
    stepThings(this);
    if (!this.playAs) this.stepNests();
    stepRules(this, DT);
    for (const z of this.zones) if (z.type === 'exit' && this.creature.alive && this.control.mode === 'body' && Math.abs(this.creature.x - z.x) < z.w / 2 + 0.3 && Math.abs(this.creature.y - z.y) < z.h / 2 + 0.3) this.run([['exit', z.to]]);
    if (this.tick % 10 === 0) this.explore();
    this.aimCamera(input);
  }
  aimCamera(input) {
    const cam = this.camera, rov = this.control.rov && this.byId(this.control.rov), who = rov ? { x: rov.x, y: rov.y + 1.2 } : this.control.mode === 'host' ? this.byId(this.control.id) : null;
    let x = who ? who.x : this.creature.x + this.creature.vx * 0.16, y = who ? who.y - 1.2 : this.creature.y + this.creature.vy * 0.1, zoom = 1 - Math.max(0, this.creature.mass - 4) * 0.018;
    if (this.control.mode === 'all') { const hs = this.hosts(); x = hs.reduce((a, h) => a + h.x, 0) / hs.length; y = hs.reduce((a, h) => a + h.y - 1, 0) / hs.length; zoom = 0.85; }
    if (input.ax !== undefined && !cam.override) { x += clamp((input.ax - x) * 0.12, -2, 2); y += clamp((input.ay - y) * 0.12, -1.2, 1.2); }
    if (cam.override) { x = cam.override.x; y = cam.override.y; zoom = cam.override.zoom; if ((cam.override.t -= DT) <= 0) cam.override = null; }
    const k = damp(cam.override ? 3 : 7, DT);
    cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k; cam.zoom += (zoom - cam.zoom) * damp(3, DT);
  }
}

// After a release the person wakes up dazed and goes back to what they were doing.
function setTimeout0(h) { h.job = h.patrol.length ? 'patrol' : 'idle'; h.path = null; h.timer = 3; }
