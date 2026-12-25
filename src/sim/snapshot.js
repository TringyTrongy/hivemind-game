import { setMass, makeCreature } from './creature.js';
import { startDive } from './diver.js';

// Saving and loading a running sim. A save is plain data and survives JSON.
const LISTS = ['humans', 'props', 'doors', 'devices', 'lamps', 'hazards', 'movers', 'nests', 'waters', 'pickups', 'rovs'];
const PLAIN = ['objective', 'alarm', 'engine', 'lastNest', 'goal', 't', 'tick'];
const HUNTING = new Set(['notice', 'look', 'investigate', 'search', 'startle', 'attack', 'flee', 'cower', 'alarm']);
const SAFE_AFTER = 2; // seconds without harm after coming back, and without anybody taking notice

export function saveSim(sim) {
  const { x, y, mass, spent, lights, feast, meals } = sim.creature, s = { creature: { x, y, mass: mass + spent, lights: lights.map((l) => ({ ...l })), feast: feast || 0, meals: [...(meals || [])] } };
  for (const k of LISTS) s[k] = (sim[k] || []).map(copyThing);
  s.pickups = s.pickups.filter((p) => p.kind !== 'wisp');
  for (const k of PLAIN) s[k] = sim[k] ?? null;
  s.flags = { ...sim.flags }; s.powers = [...sim.powers]; s.waiting = structuredClone(sim.waiting); s.stats = structuredClone(sim.stats);
  s.rules = sim.rules.map((r) => [r.done, r.was]); s.map = packBits(sim.map); s.rng = sim.rng.state();
  return s;
}

export function loadSim(sim, data) {
  const s = structuredClone(data), scripts = new Map(sim.devices.map((d) => [d.id, d])), deaths = Math.max(sim.stats.deaths, s.stats.deaths);
  for (const k of LISTS) sim[k] = s[k];
  for (const k of PLAIN) sim[k] = s[k];
  sim.flags = s.flags; sim.powers = s.powers; sim.waiting = s.waiting; sim.stats = { ...s.stats, deaths };
  sim.rules.forEach((r, i) => { [r.done, r.was] = s.rules[i] || [false, false]; });
  sim.map = unpackBits(s.map, sim.map.length); sim.rng.restore(s.rng);
  for (const d of sim.devices) { d.do = scripts.get(d.id)?.do || []; d.undo = scripts.get(d.id)?.undo || null; }
  sim.humans.forEach((h) => wakeUp(sim, h));
  for (const p of sim.props) p.held = false;
  sim.shots = []; sim.trail = []; sim.reindex();
  sim.creature = makeCreature(sim, s.creature.x, s.creature.y, s.creature.mass);
  s.creature.lights.forEach((l, i) => { if (sim.creature.lights[i]) sim.creature.lights[i] = l; });
  sim.creature.feast = s.creature.feast || 0; sim.creature.meals = s.creature.meals || [];
  if (sim.creature.mass < sim.floorMass) setMass(sim, sim.creature, sim.floorMass);
  sim.control = { mode: 'body', id: null, ids: sim.hosts().map((h) => h.id), strain: 0 };
  sim.status = 'play'; sim.invulnerable = SAFE_AFTER; sim.peace = sim.t + SAFE_AFTER; standDown(sim); sim.camera.override = null; sim.prev = {}; sim.exposedAt = -1;
  sim.refreshDoors();
  if (sim.level.playAs) startDive(sim, sim.level.playAs);
}

// Things are flat records with at most small plain objects or lists inside. Scripts stay with the level.
function copyThing(o) {
  const out = {};
  for (const k in o) { const v = o[k]; if (k !== 'do' && k !== 'undo') out[k] = v && typeof v === 'object' ? structuredClone(v) : v; }
  return out;
}

// Nobody is held, thrown or driven after a load. Only the crowd of the last deck stays together.
function wakeUp(sim, h) {
  if (h.held || h.thrown || h.host) { h.stun = Math.min(h.stun, 1); h.vx = h.vy = 0; }
  h.held = h.thrown = false;
  if (h.host && sim.crowd) return;
  if (h.state === 'host') h.state = 'idle';
  // A fair start: nobody is in the middle of a hunt.
  if (HUNTING.has(h.state)) { h.state = 'return'; h.path = null; }
  h.wary = Math.min(h.wary, 0.3); h.fear = Math.min(h.fear, 0.3);
  h.alert = 0; h.target = null; h.lastSeen = null; h.seenT = 99; h.reload = h.burst = h.wind = h.steady = 0; h.was = h.state; if (h.pose === 'aim' || h.pose === 'shoot') h.pose = 'stand';
  h.host = false; h.lent = 0;
}

// Nobody stands over the bed with a gun: whoever can see it goes back to their post if that is further off, and looks the other way.
function standDown(sim) {
  const cr = sim.creature, away = (o) => Math.hypot(o.x - cr.x, o.y - 1 - cr.y);
  for (const h of sim.humans) {
    if (!h.weapon || !h.alive || h.gone || h.calm || h.host || away(h) > 12 || sim.blocked(h.x, h.y - 1.4, cr.x, cr.y)) continue;
    if (h.home && away(h.home) > away(h) + 1) { h.x = h.home.x; h.y = h.home.y; h.vx = h.vy = 0; h.path = null; }
    h.face = Math.sign(h.x - cr.x) || 1; h.aim = h.face > 0 ? 0 : Math.PI;
  }
}

function packBits(map) {
  let out = '';
  for (let i = 0; i < map.length; i += 6) { let v = 0; for (let b = 0; b < 6; b++) if (map[i + b]) v |= 1 << b; out += String.fromCharCode(48 + v); }
  return out;
}

function unpackBits(text, n) {
  const map = new Uint8Array(n);
  for (let i = 0; i < n; i++) map[i] = ((text.charCodeAt((i / 6) | 0) - 48) >> i % 6) & 1;
  return map;
}
