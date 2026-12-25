// Turns events into sparks, smoke, light and jelly, and draws the small bright things: shots, wisps, eggs, signs of alarm.
import { clamp } from '../config.js';
import { Sprites, SPR } from './sprites.js';
import { lightHue } from './creature.js';

const { random, cos, sin, PI, min, max, abs, hypot } = Math, TAU = PI * 2;
const rr = (a, b) => a + random() * (b - a);
const CYAN = [0.35, 0.9, 1], VIOLET = [0.62, 0.42, 1], HOT = [1, 0.62, 0.22], WHITE = [1, 0.95, 0.85], DUST = [0.42, 0.40, 0.37], SMOKE = [0.10, 0.10, 0.11], STEAM = [0.80, 0.84, 0.86];
const WOOD = [0.36, 0.235, 0.125], METAL = [0.30, 0.32, 0.33], GLASS = [0.62, 0.86, 0.90], ARC = [0.62, 0.80, 1];
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// What each breakable thing is made of: colour, metal, pieces, glass.
const STUFF = { crate: [WOOD, 0, 12], barrel: [[0.13, 0.24, 0.27], 0.5, 7], fuel: [[0.55, 0.08, 0.04], 0.5, 6], chair: [METAL, 0.6, 6], pot: [METAL, 0.8, 4], tray: [METAL, 0.8, 3], toolbox: [[0.5, 0.06, 0.03], 0.4, 7], extinguisher: [[0.6, 0.04, 0.03], 0.3, 4], gascan: [[0.6, 0.13, 0.03], 0.2, 5], bucket: [METAL, 0.6, 4], fish: [[0.4, 0.5, 0.55], 0.2, 2], bag: [[0.17, 0.21, 0.15], 0, 5], bottle: [[0.1, 0.4, 0.2], 0, 0, 14], monitor: [[0.36, 0.35, 0.3], 0.1, 6, 12] };
const DOORS = { plank: [WOOD, 0, 14], heavy: [METAL, 0.6, 9], grate: [METAL, 0.7, 8], glass: [GLASS, 0, 0, 40], net: [[0.3, 0.26, 0.18], 0, 5] };
const SEARCH = new Set(['investigate', 'search', 'notice', 'check', 'lost', 'hunt']);

export class Effects {
  constructor(shared) { this.shared = shared; this.s = new Sprites(shared); this.lamps = []; this.fizz = []; this.signs = new Map(); this.debt = 0; }
  setLevel() { this.s.clear(); this.lamps.length = 0; this.fizz.length = 0; this.signs.clear(); }

  // A light that dies away.
  blink(x, y, color, r, power, life) { if (this.lamps.length > 14) this.lamps.shift(); this.lamps.push({ x, y, color, r, power, life, t: 0 }); }

  frame(sim, events, dt, view) {
    const hw = view.w / view.scale / 2 + 4, hh = view.h / view.scale / 2 + 4; this.sim = sim; this.dt = dt;
    this.near = (x, y) => abs(x - view.x) < hw && abs(y - view.y) < hh;
    for (const e of events) { const f = this[`on_${e.type}`]; if (f && (e.x === undefined || this.near(e.x, e.y))) f.call(this, e, sim); }
    // Continuous things are paid for in time, so that they look the same at any frame rate.
    this.debt = min(this.debt + dt, 0.1); let ticks = 0; while (this.debt >= 1 / 30) { this.debt -= 1 / 30; ticks++; }
    for (let i = 0; i < ticks; i++) this.breathe(sim);
    this.s.step(sim, dt); this.s.begin(); this.drawNow(sim, view); this.s.end();
    this.lamps = this.lamps.filter((l) => { l.t += dt; const f = 1 - l.t / l.life; if (f <= 0) return false; this.shared.addLight({ x: l.x, y: l.y, color: l.color, r: l.r, intensity: l.power * f * f, soft: 0.3 }); return true; });
  }

  // ---- building blocks ----
  sparks(x, y, n, speed, dir = null, wide = PI, color = HOT, life = 0.5) { for (let i = 0; i < n; i++) { const a = dir === null ? random() * TAU : dir + (random() - 0.5) * wide, v = speed * rr(0.3, 1); this.s.add(SPR.SPARK, x, y, cos(a) * v, sin(a) * v, rr(0.014, 0.026), life * rr(0.4, 1.2), color, 1, { grav: 16, drag: 1.2, bounce: 0.45, stretch: 0.9, fade: 0.6 }); } }
  smoke(x, y, n, speed, size, color, alpha, life, o = {}) { for (let i = 0; i < n; i++) { const a = random() * TAU, v = speed * random(); this.s.add(SPR.SMOKE, x + cos(a) * size * 0.4, y + sin(a) * size * 0.4, cos(a) * v + (o.vx || 0), sin(a) * v + (o.vy || 0), size * rr(0.6, 1.1), life * rr(0.6, 1.2), color, alpha, { grow: size * (o.grow ?? 0.9), grav: o.grav ?? -0.5, drag: o.drag ?? 1.6, spin: rr(-0.5, 0.5), fade: 0.75, z: rr(-0.2, 0.7) }); } }
  motes(x, y, n, speed, color, life = 1.6, o = {}) { for (let i = 0; i < n; i++) { const a = random() * TAU, v = speed * rr(0.2, 1); this.s.add(SPR.GLOW, x + cos(a) * (o.spread || 0.1), y + sin(a) * (o.spread || 0.1), cos(a) * v, sin(a) * v, rr(0.035, 0.09), life * rr(0.5, 1.3), color, rr(0.5, 1), { grav: o.grav ?? -0.8, drag: o.drag ?? 2.2, fade: 0.7, z: 0.6 }); } }
  jelly(x, y, n, speed, color = CYAN) { for (let i = 0; i < n; i++) { const a = random() * TAU, v = speed * rr(0.25, 1); this.s.add(SPR.JELLY, x, y, cos(a) * v, sin(a) * v - 1.5, rr(0.03, 0.10), rr(0.5, 1.4), color, 1, { grav: 13, drag: 0.8, bounce: 0.12, grow: -0.03, stretch: 0.02, fade: 0.35 }); } }
  drops(x, y, n, speed, up = 1) { for (let i = 0; i < n; i++) { const a = -PI / 2 + (random() - 0.5) * 2.2, v = speed * rr(0.3, 1); this.s.add(SPR.DROP, x + rr(-0.4, 0.4), y, cos(a) * v, sin(a) * v * up, rr(0.018, 0.045), rr(0.4, 0.9), [0.75, 0.9, 0.95], 1, { grav: 18, stretch: 0.12, fade: 0.3 }); } }
  bubbles(x, y, n, wide = 0.3) { for (let i = 0; i < n; i++) this.s.add(SPR.BUBBLE, x + rr(-wide, wide), y + rr(-wide, wide), rr(-0.4, 0.4), rr(-1.6, -0.6), rr(0.02, 0.07), rr(0.8, 2.2), [0.8, 1, 1], 0.9, { grav: -1.6, drag: 1.2, fade: 0.15 }); }
  glass(x, y, n, speed, dx = 0, dy = 0, color = GLASS) { for (let i = 0; i < n; i++) { const a = random() * TAU, v = speed * rr(0.2, 1); this.s.add(SPR.SHARD, x + rr(-0.15, 0.15), y + rr(-0.15, 0.15), cos(a) * v + dx, sin(a) * v + dy, rr(0.03, 0.09), rr(0.7, 1.6), color, 1, { grav: 20, bounce: 0.3, spin: rr(-14, 14), fade: 0.2, z: rr(-0.2, 0.7) }); } }
  scrap(x, y, n, speed, color, metal, size = 1, dx = 0, dy = 0, w = 0.3, h = 0.3) { for (let i = 0; i < n; i++) { const a = random() * TAU, v = speed * rr(0.3, 1), long = metal ? rr(0.08, 0.2) : rr(0.12, 0.42), k = rr(0.75, 1.15); this.s.chunk(x + rr(-w, w), y + rr(-h, h), cos(a) * v + dx * rr(0.4, 1), sin(a) * v + dy * rr(0.4, 1) - 1.5, [long * size, rr(0.03, 0.10) * size, rr(0.03, 0.09) * size], color.map((c) => c * k), metal, rr(2.5, 6)); } }
  shatter(stuff, x, y, dx, dy, w, h) { const [color, metal, n, g = 0] = stuff; if (n) this.scrap(x, y, n, 5, color, metal, 1, dx, dy, w * 0.4, h * 0.4); for (let i = 0; i < g; i++) this.glass(x + rr(-w, w) * 0.5, y + rr(-h, h) * 0.5, 1, 4, dx, dy, color === GLASS || !n ? GLASS : [0.6, 0.8, 0.75]); this.smoke(x, y, 5, 1.6, 0.35 + max(w, h) * 0.12, DUST, 0.35, 0.9); }

  // ---- events ----
  on_grip(e) { if (!e.quiet && random() < 0.5) this.s.add(SPR.DROP, e.x, e.y, rr(-1.5, 1.5), rr(-1.5, 1.5), 0.025, 0.35, [0.6, 0.9, 1], 0.8, { grav: 12, stretch: 0.1 }); }
  on_slam(e) { const k = e.power ?? 0.5; this.smoke(e.x, e.y, 4 + k * 8, 2.4, 0.3 + k * 0.25, DUST, 0.32, 0.8, { grav: 0 }); if (k > 0.5) this.scrap(e.x, e.y, k * 5, 3, [0.16, 0.17, 0.17], 0, 0.35); this.s.ripple(e.x, e.y, 0.2, 7, 0.35, [0, 0, 0], 0.6 * k, 0.22); }
  on_prop_hit(e) { if ((e.power ?? 0) > 0.3) { this.smoke(e.x, e.y, 3, 1.2, 0.2, DUST, 0.3, 0.6); if (STUFF[e.kind]?.[1] > 0.3) this.sparks(e.x, e.y + 0.2, 4, 4); } }
  on_hurt(e) {
    const amt = min(2, e.amount ?? 0.5), light = this.hueOf(); if (amt < 0.06) { if (random() < 0.3) this.motes(e.x, e.y, 1, 1.5, light, 0.8, { spread: 0.5 }); if (e.kind === 'light' && random() < 0.4) this.smoke(e.x + rr(-0.5, 0.5), e.y - 0.3, 1, 0.3, 0.2, STEAM, 0.18, 0.8, { grav: -2 }); return; }
    this.jelly(e.x, e.y, 4 + amt * 8, 6, light); this.motes(e.x, e.y, 3 + amt * 5, 4, light, 1.4); if (e.kind === 'fire' || e.kind === 'flame' || e.kind === 'steam') this.smoke(e.x, e.y, 2, 1, 0.3, STEAM, 0.25, 0.8, { grav: -2 }); if (amt > 0.3) this.blink(e.x, e.y, [0.9, 0.75, 1], 4, 0.8, 0.18);
  }
  hueOf() { const l = this.sim.creature?.lights; return l?.length ? lightHue(l[Math.floor(random() * l.length)].hue) : CYAN; }
  on_light_lose(e) { this.motes(e.x, e.y, 14, 5, this.hueOf(), 1.8); this.blink(e.x, e.y, CYAN, 5, 1.2, 0.35); }
  on_light_gain(e) { this.motes(e.x, e.y, 8, 1.6, this.hueOf(), 1.2, { spread: 0.7 }); this.blink(e.x, e.y, CYAN, 6, 1.0, 0.6); }
  on_eat_start(e) { this.motes(e.x, e.y, 6, 1.5, WHITE, 0.8, { spread: 0.5 }); }
  on_eat(e) { const c = this.hueOf(); for (let i = 0; i < 26; i++) { const a = random() * TAU, d = rr(0.9, 1.7); this.s.add(SPR.GLOW, e.x + cos(a) * d, e.y + sin(a) * d, -cos(a) * d * 2.6 - sin(a) * 1.5, -sin(a) * d * 2.6 + cos(a) * 1.5, rr(0.03, 0.08), 0.38, c, 0.9, { fade: 0.3, z: 0.6 }); } this.s.ripple(e.x, e.y, 0.5, 6, 0.5, [0.05, 0.16, 0.2], 0.9, 0.4); this.blink(e.x, e.y, c, 7, 1.6, 0.8); }
  on_death(e) { for (let i = 0; i < 5; i++) this.motes(e.x, e.y, 12, 3.5, lightHue(random()), 3.2, { spread: 0.8, grav: -0.9, drag: 1.4 }); this.jelly(e.x, e.y, 40, 8); this.blink(e.x, e.y, [0.7, 0.95, 1], 10, 3, 0.9); this.s.ripple(e.x, e.y, 0.3, 9, 0.8, [0.1, 0.25, 0.3], 1, 0.7); }
  on_respawn(e) { for (let i = 0; i < 40; i++) { const a = random() * TAU, d = rr(1, 3); this.s.add(SPR.GLOW, e.x + cos(a) * d, e.y + sin(a) * d, -cos(a) * d * 1.5, -sin(a) * d * 1.5, rr(0.03, 0.08), 0.65, lightHue(random()), 0.9, { fade: 0.4 }); } this.blink(e.x, e.y, CYAN, 7, 1.5, 0.9); }
  on_surge(e) { const a = Math.atan2(e.dy || 0, e.dx || 1); this.s.ripple(e.x, e.y, 0.3, 11, 0.6, [0.04, 0.14, 0.18], 1, 0.32); this.sparks(e.x, e.y, 16, 9, a + PI, 1.2, [0.4, 0.9, 1], 0.4); this.jelly(e.x, e.y, 6, 4); this.blink(e.x, e.y, CYAN, 6, 1.6, 0.35); }
  on_smash(e) { if (e.kind === 'strain') { this.smoke(e.x, e.y, 4, 0.8, 0.25, DUST, 0.3, 0.8, { grav: 2 }); return; } const s = STUFF[e.kind] || STUFF.crate; this.shatter(s, e.x, e.y, 0, 0, 0.6, 0.6); if (e.kind === 'monitor') { this.sparks(e.x, e.y, 14, 6); this.blink(e.x, e.y, [0.5, 0.8, 1], 4, 1.5, 0.25); } if (e.kind === 'extinguisher') this.smoke(e.x, e.y, 14, 4, 0.5, STEAM, 0.6, 1.8); }
  on_door_break(e) { const l = hypot(e.dx || 0, e.dy || 0) || 1, s = DOORS[e.kind] || DOORS.heavy, w = e.w || 1, h = e.h || 2; this.shatter(s, e.x, e.y, ((e.dx || 0) / l) * 7, ((e.dy || 0) / l) * 5, w, h); if (e.kind === 'heavy' || e.kind === 'grate') { this.sparks(e.x, e.y, 26, 9); this.blink(e.x, e.y, HOT, 5, 1.8, 0.25); } for (let i = 0; i < 3; i++) this.smoke(e.x + rr(-w, w) * 0.5, e.y + rr(-h, h) * 0.5, 3, 1.5, 0.5, DUST, 0.4, 1.3); }
  on_lamp_break(e) { const c = e.color || HOT; this.glass(e.x, e.y, 16, 4); this.sparks(e.x, e.y, 22, 7); this.blink(e.x, e.y, c, 9, 3, 0.16); this.s.add(SPR.GLOW, e.x, e.y, 0, 0, 0.8, 0.14, c, 2.5, { fade: 1 }); this.fizz.push({ x: e.x, y: e.y, t: rr(3, 7) }); if (this.fizz.length > 8) this.fizz.shift(); }
  on_lamp_flicker(e) { if (random() < 0.3) this.sparks(e.x, e.y, 3, 3); }
  on_shot(e) { const a = e.a ?? 0, big = e.kind === 'carbine' ? 1 : 0.8; this.s.add(SPR.STAR, e.x, e.y, 0, 0, 0.55 * big, 0.06, [1, 0.72, 0.35], 1.8, { rot: a, fade: 1 }); this.s.add(SPR.FLAME, e.x + cos(a) * 0.2, e.y + sin(a) * 0.2, cos(a) * 2, sin(a) * 2, 0.17 * big, 0.07, [1.6, 1.4, 1.1], 1, { rot: -a, fade: 1 }); this.sparks(e.x, e.y, 3, 10, a, 0.5, HOT, 0.12); this.smoke(e.x, e.y, 1, 0.5, 0.12, [0.5, 0.5, 0.5], 0.3, 0.7, { vx: cos(a) * 1.5, vy: sin(a) * 1.5 }); this.s.chunk(e.x - cos(a) * 0.5, e.y, -cos(a) * 1.5 + rr(-1, 1), -3.5, [0.05, 0.02, 0.02], [0.62, 0.42, 0.16], 0.8, 2); this.blink(e.x, e.y, [1, 0.70, 0.35], 7, 2.6 * big, 0.07); }
  on_ricochet(e) { const a = e.nx || e.ny ? Math.atan2(e.ny || 0, e.nx || 0) : null; this.sparks(e.x, e.y, 7, 7, a, 2.4); this.smoke(e.x, e.y, 1, 0.6, 0.12, DUST, 0.4, 0.5); this.blink(e.x, e.y, HOT, 2, 0.8, 0.07); }
  on_hit(e) { if (e.what === 'armor') { this.sparks(e.x, e.y, 9, 6); return; } if (e.what === 'swing') { this.s.ripple(e.x, e.y, 0.1, 5, 0.25, [0, 0, 0], 0.5, 0.15); return; } if (e.what !== 'human') return; this.smoke(e.x, e.y, 1, 0.8, 0.16, DUST, 0.35, 0.5); this.motes(e.x, e.y, e.kind === 'bullet' ? 5 : 3, 2.5, [1, 0.86, 0.62], 0.9); }
  on_fall_body(e, sim) { this.smoke(e.x, e.y - 0.05, 4, 1.4, 0.22, DUST, 0.32, 0.8, { grav: 0 }); if (e.id) { const h = sim.byId(e.id); if (h && !h.alive) for (let i = 0; i < 14; i++) this.s.add(SPR.GLOW, e.x + rr(-0.5, 0.5), e.y - rr(0.1, 1.2), rr(-0.2, 0.2), rr(-0.9, -0.2), rr(0.03, 0.07), rr(1.5, 3.5), [1, 0.85, 0.6], 0.6, { drag: 0.3, fade: 0.8, z: 0.6 }); } } // no blood: the light goes out of them
  on_explode(e) {
    const r = e.r || 3; this.blink(e.x, e.y, [1, 0.60, 0.26], r * 3.2, 5, 0.5); this.s.add(SPR.GLOW, e.x, e.y, 0, 0, r * 0.9, 0.10, [1, 0.8, 0.5], 2.5, { fade: 1 }); this.s.ripple(e.x, e.y, 0.4, r * 5.5, 0.9, [0.10, 0.05, 0.015], 1.4, 0.35); this.blink(e.x, e.y, [1, 0.42, 0.12], r * 2.4, 2.2, 1.5);
    for (let i = 0; i < 46; i++) { const a = random() * TAU, v = rr(0.5, r * 2.2); this.s.add(SPR.FLAME, e.x + cos(a) * 0.3, e.y + sin(a) * 0.3, cos(a) * v, sin(a) * v - 0.6, rr(0.35, 1.0), rr(0.35, 1.05), [2.4, 1.9, 1.6], 1, { drag: 3.2, grow: 0.8, grav: -3, spin: rr(-2, 2), fade: 0.6, z: rr(-0.4, 0.8) }); }
    this.smoke(e.x, e.y, 18, r * 1.6, 0.75, SMOKE, 0.75, 2.4, { grav: -1.6 }); this.sparks(e.x, e.y, 90, 17, null, PI, HOT, 1.2); this.scrap(e.x, e.y, 14, 11, [0.14, 0.13, 0.12], 0.4);
  }
  on_steam(e) { if (e.id) this.smoke(e.x, e.y, 5, 1.5, 0.3, STEAM, 0.5, 0.9); }
  on_suit_open(e) { this.smoke(e.x, e.y, 16, 4, 0.45, STEAM, 0.7, 1.6); this.sparks(e.x, e.y, 24, 8); this.scrap(e.x, e.y, 5, 5, [0.62, 0.42, 0.16], 0.8, 0.7); }
  on_hose_pull(e) { this.smoke(e.x, e.y, 3, 2, 0.2, STEAM, 0.5, 0.6); }
  on_claw(e) { this.s.ripple(e.x, e.y, 0.2, 7, 0.35, [0, 0, 0], 0.8, 0.2); }
  on_splash(e) { const k = e.power ?? 0.5; this.drops(e.x, e.y, 8 + k * 34, 3 + k * 6); this.smoke(e.x, e.y, 3 + k * 5, 1.5, 0.3, STEAM, 0.25, 0.6); this.bubbles(e.x, e.y + 0.5, 4 + k * 12, 0.5); }
  on_flame_on(e) {
    if (e.a === undefined) return; const a = e.a, len = e.len || 3.4, v = len * 3.4;
    for (let i = 0; i < 3; i++) { const q = a + rr(-0.16, 0.16), k = rr(0.75, 1.1); this.s.add(SPR.FLAME, e.x + cos(a) * 0.1, e.y + sin(a) * 0.1, cos(q) * v * k, sin(q) * v * k, rr(0.07, 0.12), rr(0.24, 0.36), [1.25, 1.1, 1], 1, { grow: 1.5, drag: 1.2, grav: -4, spin: rr(-4, 4), fade: 0.5, z: rr(-0.1, 0.6) }); }
    if (random() < 0.35) this.smoke(e.x + cos(a) * len * 0.8, e.y + sin(a) * len * 0.8, 1, 0.5, 0.35, SMOKE, 0.4, 1.2, { grav: -3 }); if (random() < 0.4) this.sparks(e.x, e.y, 2, 9, a, 0.5, HOT, 0.4);
    this.blink(e.x + cos(a) * len * 0.45, e.y + sin(a) * len * 0.45, [1, 0.52, 0.18], 7, rr(1.4, 2.0), 0.12);
  }
  on_hum(e) { this.s.ripple(e.x, e.y, 0.5, 13, 0.7, [0.02, 0.06, 0.08], 0.8, 0.7); this.motes(e.x, e.y, 12, 3, CYAN, 1, { spread: 0.8 }); } // the great ring is drawn in post
  on_knock(e, sim) { // dust jumps off the plate, and a ring runs along it
    const w = sim.creature.wall, nx = e.nx ?? w?.x ?? 0, ny = e.ny ?? w?.y ?? -1; this.smoke(e.x, e.y, 5, 1.1, 0.16, DUST, 0.42, 0.7, { vx: nx * 1.2, vy: ny * 1.2, grav: 1.5 }); this.scrap(e.x, e.y, 2, 1.6, [0.16, 0.17, 0.17], 0, 0.22, nx * 2, ny * 2, 0.1, 0.1);
    this.s.ripple(e.x, e.y, 0.1, 9, 0.55, [0.02, 0.03, 0.03], 0.55, 0.45); this.s.ripple(e.x, e.y, 0.05, 5, 0.4, [0, 0, 0], 0.4, 0.7);
  }
  on_feast(e) { const first = e.start !== false; for (let i = 0; i < (first ? 44 : 12); i++) { const a = random() * TAU, d = rr(1.5, 4); this.s.add(SPR.GLOW, e.x + cos(a) * d, e.y + sin(a) * d, -cos(a) * d * 2 - sin(a) * 3, -sin(a) * d * 2 + cos(a) * 3, rr(0.03, 0.10), rr(0.4, 0.7), lightHue(random()), 1, { fade: 0.4, z: 0.6 }); } if (!first) return; this.s.ripple(e.x, e.y, 0.5, 15, 1.1, [0.06, 0.18, 0.22], 1.2, 0.8); this.blink(e.x, e.y, [0.6, 0.9, 1], 10, 1.3, 0.8); }
  on_feast_end(e) { this.motes(e.x, e.y, 18, 1.4, this.hueOf(), 1.8, { spread: 0.7 }); }
  on_shock(e, sim) { const w = sim.byId?.(e.id) || sim.waters.find((q) => q.id === e.id); if (w) for (let i = 0; i < 2; i++) { const x = clamp(e.x ?? sim.creature.x, w.x0, w.x1) + rr(-1, 1); if (x > w.x0 && x < w.x1) { this.sparks(x, w.level, 8, 7, -PI / 2, 2.2, ARC, 0.5); this.drops(x, w.level, 3, 4); } } }
  on_shed(e) { this.jelly(e.x, e.y, 10, 3); this.motes(e.x, e.y, 6, 2, CYAN); }
  on_pickup(e) { this.motes(e.x, e.y, 12, 3, e.kind === 'memory' ? [1, 0.8, 0.45] : CYAN, 1.4); this.blink(e.x, e.y, e.kind === 'memory' ? [1, 0.75, 0.4] : CYAN, 4, 1, 0.5); }
  on_thread_in(e) { this.motes(e.x, e.y, 18, 2.5, VIOLET, 1.4); this.s.ripple(e.x, e.y, 0.1, 5, 0.35, [0.2, 0.12, 0.4], 1, 0.5); this.blink(e.x, e.y, VIOLET, 5, 1.8, 0.5); }
  on_thread_out(e) { this.motes(e.x, e.y, 10, 1.6, VIOLET, 1.6); }
  on_host_die(e) { this.motes(e.x, e.y, 16, 3, VIOLET, 2); }
  on_thread_fail(e) { this.motes(e.x, e.y, 4, 1, VIOLET, 0.5); }
  on_nest_wake(e) { for (let i = 0; i < 50; i++) { const a = random() * TAU, v = rr(0.5, 4.5); this.s.add(SPR.GLOW, e.x, e.y, cos(a) * v, sin(a) * v, rr(0.03, 0.09), rr(1.2, 3.5), lightHue(random()), 0.9, { drag: 1.6, grav: -0.5, fade: 0.7, bounce: 0.3 }); } this.s.ripple(e.x, e.y, 0.4, 7, 1.0, [0.06, 0.24, 0.3], 1, 1.4); this.blink(e.x, e.y, CYAN, 10, 2.4, 1.4); }
  on_disarm(e) { this.sparks(e.x, e.y, 4, 3); }
  on_rov_cut(e) { this.sparks(e.x, e.y, 5, 6, null, PI, [1, 0.85, 0.5], 0.4); this.blink(e.x, e.y, [0.8, 0.9, 1], 3, 1, 0.1); }
  on_rov_down(e) { this.sparks(e.x, e.y, 24, 6); this.bubbles(e.x, e.y, 24); this.blink(e.x, e.y, HOT, 5, 2, 0.3); }
  on_gasp(e) { this.drops(e.x, e.y, 8, 2); }
  on_alarm(e) { if (e.on) this.blink(e.x, e.y, [1, 0.15, 0.08], 8, 2, 0.5); }

  // ---- things that go on ----
  breathe(sim) {
    const cr = sim.creature, s = this.s;
    for (const z of sim.hazards) {
      if (!z.active || !this.near(z.x, z.y)) continue; const [dx, dy] = DIRS[z.dir] || DIRS.up, len = z.len || 3;
      if (z.type === 'steam') for (let i = 0; i < 2; i++) s.add(SPR.SMOKE, z.x, z.y, dx * len * 3.2 + rr(-0.7, 0.7), dy * len * 3.2 + rr(-0.7, 0.7), 0.10, rr(0.45, 0.7), STEAM, 0.62, { grow: 0.95, drag: 2.1, spin: rr(-1, 1), fade: 0.7, z: rr(-0.1, 0.7) });
      else if (z.type === 'flame') { for (let i = 0; i < 2; i++) s.add(SPR.FLAME, z.x + rr(-0.1, 0.1), z.y + rr(-0.1, 0.1), dx * len * 2.4 + rr(-0.5, 0.5), dy * len * 2.4 + rr(-0.5, 0.5), rr(0.15, 0.22), rr(0.35, 0.55), [1.2, 1.05, 1], 1, { grow: 0.55, drag: 1.0, grav: -2, spin: rr(-3, 3), fade: 0.6, z: rr(-0.1, 0.6) }); if (random() < 0.12) this.smoke(z.x + dx * len, z.y + dy * len, 1, 0.4, 0.3, SMOKE, 0.4, 1.3, { grav: -2.5 }); this.flare(z, dx, dy, len); }
      else if (z.type === 'spark') { if (random() < 0.45) { this.sparks(z.x, z.y, 7, 6, Math.atan2(dy, dx), 1.5, [0.7, 0.85, 1], 0.45); this.blink(z.x + dx * 0.5, z.y + dy * 0.5, [0.6, 0.8, 1], 5, 1.6, 0.09); } }
    }
    this.fizz = this.fizz.filter((f) => { f.t -= 1 / 30; if (random() < 0.035) { this.sparks(f.x, f.y, 5, 3, PI / 2, 1.4); this.blink(f.x, f.y, [0.8, 0.85, 1], 3, 0.8, 0.07); } return f.t > 0; });
    if (cr?.alive && !cr.hidden) {
      if (cr.surge > 0) { this.jelly(cr.x, cr.y, 1, 2); for (let i = 0; i < 3; i++) s.add(SPR.GLOW, cr.x + rr(-0.5, 0.5), cr.y + rr(-0.5, 0.5), cr.vx * 0.1, cr.vy * 0.1, rr(0.06, 0.16), rr(0.25, 0.5), CYAN, 0.45, { drag: 3, fade: 1 }); }
      else if (cr.inWater) { if (random() < 0.05 + min(0.5, cr.speed * 0.05)) this.bubbles(cr.x, cr.y, 1, 0.6); }
      else if (random() < 0.03 + cr.speed * 0.012) { const n = cr.nodes[Math.floor(random() * cr.nodes.length)]; s.add(SPR.DROP, n.x, n.y + n.r * 0.8, 0, 0.3, rr(0.02, 0.035), 0.8, [0.6, 0.85, 0.95], 0.9, { grav: 14, stretch: 0.12, fade: 0.2 }); }
      if (cr.dim < 0.5 && random() < 0.10) s.add(SPR.GLOW, cr.x + rr(-1, 1), cr.y + rr(-1, 1), rr(-0.2, 0.2), rr(-0.5, -0.1), rr(0.015, 0.03), rr(1.2, 2.6), this.hueOf(), 0.7, { fade: 0.8, z: 0.6 });
    }
    if (cr?.feast > 0 && cr.alive) { const n = cr.nodes[Math.floor(random() * cr.nodes.length)], c = this.hueOf(); for (let i = 0; i < 2; i++) s.add(SPR.GLOW, n.x + rr(-0.4, 0.4), n.y + rr(-0.4, 0.4), cr.vx * 0.15 + rr(-0.8, 0.8), cr.vy * 0.15 + rr(-1.4, 0.2), rr(0.03, 0.09), rr(0.4, 1), c, 0.9, { drag: 1.5, fade: 0.8, z: 0.6 }); }
    for (const w of sim.waters) if (w.shock > 0) this.live(w);
    for (const h of sim.humans) {
      if (h.gone || !this.near(h.x, h.y)) continue;
      if (h.alive && (h.swim || h.kind === 'diver' || h.kind === 'suit') && random() < 0.10 && sim.waterAt(h.x, h.y - h.h * 0.8)) this.bubbles(h.x - h.face * 0.15, h.y - h.h * 0.92, h.kind === 'suit' ? 2 : 1, 0.08);
      if (h.fuse > 0) { this.s.add(SPR.FLAME, h.x - h.face * 0.28, h.y - 1.3, -h.face * rr(2, 4), rr(-2.5, -1), 0.08, 0.25, [1.2, 1, 1], 1, { grow: 0.6, spin: 3 }); this.smoke(h.x - h.face * 0.3, h.y - 1.35, 1, 1, 0.14, STEAM, 0.5, 0.5, { vx: -h.face * 2 }); }
      if (h.kind === 'suit' && h.open && random() < 0.25) this.smoke(h.x - h.face * 0.45, h.y - 1.6, 1, 0.7, 0.18, STEAM, 0.4, 0.8, { grav: -2 });
    }
  }
  // Water under a broken lamp: light crawls over it, and it spits. Seen from across a room, or it is not fair.
  live(w) {
    const v = this.shared.uniforms.uView.value, a = max(w.x0, v.x - v.z / 2 - 2), b = min(w.x1, v.x + v.z / 2 + 2), wide = b - a; if (wide <= 0 || !this.near(v.x, w.level)) return;
    for (let i = min(3, 1 + wide / 8); i > 0; i--) { const x = a + random() * wide; if (random() < 0.5) this.blink(x, w.level - 0.2, ARC, rr(3.5, 6), rr(0.7, 1.7), 0.09); if (random() < 0.22) this.sparks(x, w.level - 0.05, 3, 5, -PI / 2, 1.6, ARC, 0.4); if (random() < 0.12) this.smoke(x, w.level - 0.1, 1, 0.3, 0.22, STEAM, 0.25, 0.9, { grav: -1.8 }); }
  }
  drawLive(w, t) {
    const s = this.s, v = this.shared.uniforms.uView.value, a = max(w.x0, v.x - v.z / 2 - 1), b = min(w.x1, v.x + v.z / 2 + 1); if (b <= a || !this.near(v.x, w.level)) return;
    const n = min(12, Math.ceil((b - a) / 1.5)), beat = Math.floor(t * 16), k = min(1, w.shock * 2.5), noise = (q) => abs(sin(q * 127.1 + beat * 311.7) * 43758.5) % 1;
    for (let i = 0; i < n; i++) {
      if (noise(i + 0.3) < 0.2) continue; const deep = i % 3 === 2 ? 1 : 0; let x = a + noise(i) * (b - a), y = w.level - 0.03, dir = noise(i + 7) < 0.5 ? -1 : 1;
      for (let j = 0; j < 7; j++) { // a crooked line along the surface, or down into it
        const dx = dir * (deep ? 0.12 : 0.34) * (0.4 + noise(i * 9 + j)), dy = deep ? 0.3 * (0.5 + noise(i * 5 + j)) : (noise(i * 3 + j) - 0.62) * 0.55 + (w.level - 0.03 - y) * 0.45, len = hypot(dx, dy) / 2, nx = x + dx, ny = min(w.y1, y + dy); if (nx < w.x0 || nx > w.x1) break;
        s.now(SPR.SPARK, (x + nx) / 2, (y + ny) / 2, 0.04, 0.72, 0.88, 1, 2.6 * k * (1 - j / 9), Math.atan2(y - ny, dx), len / 0.04 * 1.15, i, 0.75); x = nx; y = ny;
      }
      s.now(SPR.GLOW, x, y, 0.24, 0.5, 0.72, 1, 1.1 * k, 0, 1, i, 0.75);
    }
  }
  flare(z, dx, dy, len) { this.blink(z.x + dx * len * 0.4, z.y + dy * len * 0.4, [1, 0.5, 0.16], 6.5, rr(1.1, 1.6), 0.1); }

  drawNow(sim, view) {
    const s = this.s, t = this.shared.uniforms.uTime.value;
    for (const q of sim.shots) { const v = hypot(q.vx, q.vy) || 1, len = min(1.3, v * q.t + 0.15) / 2; s.now(SPR.SPARK, q.x - (q.vx / v) * len, q.y - (q.vy / v) * len, 0.035, 1, 0.80, 0.45, 1.3, Math.atan2(-q.vy, q.vx), len / 0.035); s.now(SPR.GLOW, q.x, q.y, 0.12, 1, 0.8, 0.5, 0.8); this.shared.addLight({ x: q.x, y: q.y, color: [1, 0.75, 0.4], r: 2.5, intensity: 0.5, shadow: false }); }
    sim.pickups.forEach((p, i) => {
      if (!this.near(p.x, p.y)) return; const seed = (i * 0.37) % 1;
      if (p.kind === 'wisp') { const k = min(1, p.ttl / 1.5), blink = p.ttl < 2 ? 0.55 + 0.45 * sin(t * 16) : 1, c = lightHue(((p.x * 0.13) % 1 + 1) % 1), b = k * blink; s.now(SPR.GLOW, p.x, p.y, 0.55, ...c, 0.55 * b, 0, 1, seed, 0.6); s.now(SPR.STAR, p.x, p.y, 0.32 + 0.04 * sin(t * 5), ...c, 0.7 * b, 0, 1, seed, 0.6); if (random() < 0.4) s.add(SPR.GLOW, p.x, p.y, rr(-0.3, 0.3), rr(-0.3, 0.3), 0.03, 0.8, c, 0.6, { fade: 0.9 }); this.shared.addLight({ x: p.x, y: p.y, color: c, r: 3, intensity: 0.7 * b }); }
      else if (p.kind === 'egg') { const grow = p.age === undefined ? 1 : clamp((p.age + 1.5) * 1.2, 0.2, 1); s.now(SPR.EGG, p.x, p.y, 0.44 * grow * (1 + 0.03 * sin(t * 1.6)), ...CYAN, 1, 0, 1, seed, 0.3); this.shared.addLight({ x: p.x, y: p.y, color: CYAN, r: 3, intensity: 0.45 }); }
      else if (p.kind === 'memory') { const b = 0.8 + 0.2 * sin(t * 2); s.now(SPR.GLOW, p.x, p.y, 0.6, 1, 0.70, 0.34, 0.25 * b, 0, 1, seed, -0.05); if (sin(t * 1.3 + seed * 9) > 0.9) s.now(SPR.STAR, p.x + 0.1, p.y - 0.08, 0.25, 1, 0.85, 0.6, 0.8); this.shared.addLight({ x: p.x, y: p.y, color: [1, 0.72, 0.4], r: 2.6, intensity: 0.5 * b }); }
    });
    for (const w of sim.waters) if (w.shock > 0) this.drawLive(w, t);
    for (const h of sim.humans) if (!h.gone) this.sign(h, t);
  }

  // Alarm without icons. Uneasy: a dull ember that rises and fades. Searching: it swings from side to side. Alarmed: a red-white spike.
  sign(h, t) {
    if (!h.alive || h.host || h.held || h.pose === 'sleep') { this.signs.delete(h.id); return; }
    const mood = h.mood, level = h.alert > 0.6 || mood === 'alarmed' || mood === 'panicked' ? 3 : SEARCH.has(h.state) ? 2 : h.alert > 0.2 || mood === 'uneasy' ? 1 : 0;
    let g = this.signs.get(h.id); if (!g) this.signs.set(h.id, (g = { level: 0, t: 0, a: 0 }));
    if (level !== g.level) { if (level > g.level) g.t = 0; g.level = level; }
    g.t += this.dt; g.a += ((level ? 1 : 0) - g.a) * min(1, this.dt * 6); if (g.a < 0.02 || !this.near(h.x, h.y)) return;
    const s = this.s, x = h.x, y = h.y - h.h - 0.32 - 0.16 * min(1, g.t * 5), pop = max(0, 1 - g.t * 3.2), kind = level || 1;
    if (kind === 3) { s.now(SPR.STAR, x, y, 0.50 + 0.6 * pop, 1, 0.16, 0.07, g.a * (2.6 + 0.5 * sin(t * 9) + 3 * pop), 0, 1, 0, 0.7); s.now(SPR.GLOW, x, y, 0.14 + 0.2 * pop, 1, 0.75, 0.6, g.a, 0, 1, 0, 0.7); }
    else if (kind === 2) { for (let i = 0; i < 4; i++) { const p = sin(t * 3.4 - i * 0.16); s.now(SPR.GLOW, x + p * 0.26, y - (1 - p * p) * 0.06, 0.17 - i * 0.025, 1, 0.58, 0.12, g.a * (1.9 - i * 0.45), 0, 1, 0, 0.7); } }
    else { const f = (t * 0.6 + h.x * 0.1) % 1; s.now(SPR.GLOW, x, y + 0.12 - f * 0.26, 0.14, 1, 0.70, 0.30, g.a * 1.5 * sin(f * PI), 0, 1, 0, 0.7); }
  }
  dispose() { this.s.dispose(); }
}
