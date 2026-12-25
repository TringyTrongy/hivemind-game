import * as THREE from '../../vendor/three.module.min.js';
import { BACK, TILE } from '../config.js';
import { Kit } from './kit.js';
import { DECO } from './decor.js';
import { picture } from './print.js';

const MOVING_LIMIT = 46; // separate meshes for turning and swinging parts, per level

// Places the level's own decos and fills the rooms with furniture that fits the theme.
export class Dresser {
  constructor(sim, theme, kit, sheet, mats, rng, girders = []) {
    Object.assign(this, { sim, theme, kit, sheet, mats, rng }); this.group = new THREE.Group(); this.lights = []; this.movers = []; this.taken = []; this.engine = 1;
    for (const d of sim.deco) this.place(d.kind, d.x, d.bottom ?? d.y + (d.h || 1) / 2, d.w || 1, d.h || 1, d);
    this.taken.push(...girders); this.reserve(); this.fill();
  }

  // Draws one deco into its box (x centre, bottom line, w, h).
  place(kind, x, bottom, w, h, more = {}) {
    const def = DECO[kind]; if (!def) return;
    const [where, nw, nh, z, draw, stretch] = def, W = stretch && w > 1 ? w : nw, H = stretch && h > 1 ? h : nh, depth = more.z ?? z;
    const y = where === 'floor' ? bottom : where === 'hang' ? bottom - h : bottom - h / 2, kit = this.kit;
    // Front silhouettes come forward; everything else keeps its depth. Standing things rest on the floor line.
    kit.at(x, y, depth, (k) => draw(k, W, H, this.tools(more, x, y, depth)), 0, more.flip ? -1 : 1, 1);
    if (where === 'floor') this.taken.push([x - W / 2, x + W / 2, bottom - H, bottom]); else this.taken.push([x - W / 2, x + W / 2, y - (where === 'hang' ? 0 : H / 2), y + (where === 'hang' ? H : H / 2)]);
  }

  tools(more, x, y, z) {
    const self = this;
    return {
      rng: this.rng, theme: this.theme, color: more.color, text: more.text, print: (s) => this.sheet.text(s), pic: (n) => picture(this.sheet, n),
      light: (dx, dy, color, r, intensity) => { const m = this.kit.m; this.lights.push({ x: m[0] * dx + m[2] * dy + m[4], y: m[1] * dx + m[3] * dy + m[5], color, r, intensity, key: 'deco' + this.lights.length, soft: 0.45, shadow: true, bodies: false }); },
      move(draw, update, dx = 0, dy = 0, dz = 0) {
        const m = self.kit.m, X = m[0] * dx + m[2] * dy + m[4], Y = m[1] * dx + m[3] * dy + m[5];
        if (self.movers.length >= MOVING_LIMIT) { self.kit.at(dx, dy, dz, draw); return; }
        const kit = new Kit(); kit.m = [m[0], 0, 0, m[3], 0, 0, 0]; draw(kit);
        const mesh = new THREE.Mesh(kit.geometry(), self.mats.uber); mesh.position.set(X, -Y, m[6] + dz); self.group.add(mesh);
        self.movers.push({ update, api: { offset: (a, b) => mesh.position.set(X + a, -(Y + b), m[6] + dz), turn: (a) => { mesh.rotation.z -= a; }, angle: (a) => { mesh.rotation.z = -a; }, roll: (a) => { mesh.rotation.x += a; } }, x: X, y: Y });
      },
    };
  }

  // Keep furniture away from what the player has to see or use.
  reserve() {
    const { sim } = this, box = (o, px, py) => this.taken.push([o.x - (o.w || 1) / 2 - px, o.x + (o.w || 1) / 2 + px, o.y - (o.h || 1) / 2 - py, o.y + (o.h || 1) / 2 + py]);
    for (const d of sim.doors) box(d, 0.55, 0.3); for (const d of sim.devices) box({ x: d.x, y: d.y, w: 0.8, h: 1.4 }, 0.35, 0.4); for (const n of sim.nests) box({ x: n.x, y: n.y, w: 2.4, h: 2 }, 0.3, 0.5);
    for (const z of sim.hazards) box({ x: z.x, y: z.y, w: 1.6, h: 1.6 }, 0, 0); for (const z of sim.zones) if (z.type === 'exit') box(z, 0.4, 0.4); for (const m of sim.movers) { box(m, 0.4, 0.5); if (m.b) box({ ...m, x: m.b.x, y: m.b.y }, 0.4, 0.5); }
    for (const l of sim.lamps) box({ x: l.x, y: l.y, w: l.kind === 'tube' ? 1.5 : 1, h: 0.8 }, 0.15, 0.3);
    const g = sim.grid; for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) if (g.ladder(c, r)) this.taken.push([c - 0.1, c + 1.1, r - 1, r + 1]); else if (g.at(c, r) === TILE.PLATFORM) this.taken.push([c, c + 1, r - 0.05, r + 0.25]);
  }
  free(x0, x1, y0, y1) { return !this.taken.some(([a, b, c, d]) => x1 > a && x0 < b && y1 > c && y0 < d); }
  take(x0, x1, y0, y1) { this.taken.push([x0, x1, y0, y1]); }

  fill() {
    const { sim, theme, rng } = this, g = sim.grid, amount = sim.level.look?.dress ?? 1; if (amount <= 0) return;
    const room = (c, r) => !g.solid(c, r) && g.at(c, r) !== TILE.NARROW && g.backAt(c, r) === BACK.ROOM, pick = (l) => l[Math.floor(rng() * l.length)];
    const tall = (c, r) => { let n = 0; while (room(c, r - n) && n < 9) n++; return n; };
    // Along the floors.
    for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
      if (!room(c, r) || !g.solid(c, r + 1) || (c > 0 && room(c - 1, r) && g.solid(c - 1, r + 1))) continue;
      let e = c; while (room(e, r) && g.solid(e, r + 1)) e++;
      let x = c + 0.25 + rng() * 0.6;
      while (x < e - 0.6) {
        const kind = pick(theme.dress), def = DECO[kind], head = tall(Math.floor(x), r);
        if (rng() > amount * 0.72 || !def) { x += 0.6 + rng() * 1.6; continue; }
        const wide = def[5] ? Math.min(def[1] * (0.7 + rng() * 0.8), e - x - 0.2) : def[1], high = Math.min(def[2] * (def[5] ? 0.8 + rng() * 0.5 : 1), head - 0.55);
        if (wide < Math.min(0.8, def[1]) || high < def[2] * 0.6 || !this.free(x, x + wide, r + 1 - high, r + 1)) { x += 0.5; continue; }
        this.place(kind, x + wide / 2, r + 1, Math.max(wide, 1.01), Math.max(high, 1.01)); x += wide + 0.15 + rng() * rng() * 2.6;
      }
    }
    // On the walls, at eye height, then higher up in tall rooms.
    if (theme.wall.length) for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
      if (!room(c, r) || !g.solid(c, r + 1)) continue;
      const head = tall(c, r); for (const y of head > 5 ? [1.75, 3.6] : head > 2 ? [1.75] : []) {
        if (rng() > amount * 0.2) continue;
        const kind = pick(theme.wall), def = DECO[kind], w = def[1], h = def[2], X = c + 0.5, Y = r + 1 - y, rib = theme.ribEvery ? Math.abs(X - Math.round(X / theme.ribEvery) * theme.ribEvery) : 9;
        if (rib < w / 2 + 0.2 || Y - h / 2 < r + 1.2 - head || !room(Math.floor(X - w / 2), Math.floor(Y)) || !room(Math.floor(X + w / 2), Math.floor(Y)) || !this.free(X - w / 2 - 0.1, X + w / 2 + 0.1, Y - h / 2, Y + h / 2)) continue;
        this.place(kind, X, Y + h / 2, 1, h);
      }
    }
    // From the ceilings.
    if (theme.hang.length) for (let r = 1; r < g.h; r++) for (let c = 0; c < g.w; c++) {
      if (!room(c, r) || !g.solid(c, r - 1) || rng() > amount * 0.1) continue;
      let depth = 0; while (room(c, r + depth) && depth < 9) depth++;
      const kind = pick(theme.hang), def = DECO[kind], w = def[1], h = Math.min(def[2], depth - 2.3), X = c + 0.5;
      if (h < 0.5 || !room(Math.floor(X - w / 2), r) || !room(Math.floor(X + w / 2), r) || !g.solid(Math.floor(X - w / 2), r - 1) || !g.solid(Math.floor(X + w / 2), r - 1) || !this.free(X - w / 2, X + w / 2, r, r + h)) continue;
      this.place(kind, X, r + Math.max(1.01, h), w, Math.max(1.01, h));
    }
  }

  frame(sim, dt, view, addLight) {
    const running = sim.engine === false ? 0 : 1; this.engine += (running - this.engine) * Math.min(1, dt * 0.7); this.clock = (this.clock || 0) + dt * this.engine;
    const hw = view.w / view.scale / 2 + 5, hh = view.h / view.scale / 2 + 5;
    for (const m of this.movers) if (Math.abs(m.x - view.x) < hw && Math.abs(m.y - view.y) < hh) m.update(m.api, sim, this.engine > 0.02 ? this.clock : sim.t, this.engine, dt);
    for (const l of this.lights) if (Math.abs(l.x - view.x) < hw + l.r && Math.abs(l.y - view.y) < hh + l.r) addLight(l);
  }
}
