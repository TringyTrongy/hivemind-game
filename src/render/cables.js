// The lines that tie people and machines to the surface: the diver's umbilical and the ROV's tether.
import { Ribbons, Rope, RIBBON } from './ribbons.js';

const N = 15, STEP = 1 / 60, HOSE = [0.42, 0.30, 0.10], TETHER = [0.50, 0.46, 0.10], STRIPE = [0.10, 0.09, 0.08];

export class Cables {
  constructor(shared) { this.r = new Ribbons(shared, 8, 60); this.r.mesh.renderOrder = 8; this.group = this.r.mesh; this.ropes = new Map(); this.left = 0; }
  setLevel() { this.ropes.clear(); }
  frame(sim, events, dt, view) {
    this.left = Math.min(this.left + dt, 0.1); let steps = 0; while (this.left >= STEP) { this.left -= STEP; steps++; }
    this.r.begin();
    const top = view.y - view.h / view.scale / 2 - 4;
    for (const h of sim.humans) if (h.kind === 'diver' && !h.gone) this.line(sim, h.id, h.x - h.face * 0.24, h.y - 1.45, h.x - h.face * 1.2, top, HOSE, 0.040, steps);
    for (const v of sim.rovs || []) { const w = sim.waterAt(v.x, v.y); this.line(sim, v.id, v.x - Math.cos(v.aim || 0) * 0.35, v.y - 0.25, v.x - Math.cos(v.aim || 0) * 1.5, Math.max(top, w ? w.level : v.y - 3), TETHER, 0.016, steps); }
    this.r.end();
  }
  line(sim, id, x0, y0, x1, y1, color, wide, steps) {
    let c = this.ropes.get(id); if (!c) this.ropes.set(id, (c = { rope: new Rope(N), x: x1, y: y1 }));
    c.x += (x1 - c.x) * 0.03; c.y = y1; const d = Math.hypot(c.x - x0, c.y - y0);
    for (let i = 0; i < Math.min(steps, 4); i++) c.rope.step(x0, y0, c.x, c.y, true, d * 1.10 + 0.3, 0, 2.5, 0.93, sim.t, 14, 0.3, 6);
    const o = this.r.add(N, RIBBON.CABLE, 0.3, 0, 1, color, STRIPE); if (o < 0 || c.rope.fresh) return;
    for (let i = 0; i < N; i++) { const j = o + i * 4, p = c.rope.p; this.r.data[j] = p[i * 2]; this.r.data[j + 1] = p[i * 2 + 1]; this.r.data[j + 2] = -0.25; this.r.data[j + 3] = wide; }
  }
  dispose() { this.r.dispose(); }
}
