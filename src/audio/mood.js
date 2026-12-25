import { clamp, dist } from './util.js';

// Reads the room: who is hunting whom, and how close it is. Everything is 0..1 and moves slowly enough to be music.
export class Mood {
  constructor() { this.fight = 0; this.stalk = 0; this.release = 0; this.fear = 0; this.prey = null; this.heat = 0; this.peak = 0; this.attackers = 0; }
  reset() { Object.assign(this, new Mood()); }
  excite(amount) { this.heat = Math.min(1, this.heat + amount); }
  step(sim, dt) {
    const c = sim.creature, eye = sim.control?.mode === 'body' || !sim.byId ? c : sim.byId(sim.control.id) || c; let hunters = 0, afraid = 0, near = null, nd = 99;
    for (const h of sim.humans || []) {
      if (!h.alive || h.gone || h.host) continue;
      const d = dist(h.x, h.y - 1, eye.x, eye.y); if (d > 24) continue;
      if (h.state === 'attack') hunters++; else if (h.alert > 0.5) afraid++;
      if (d < nd) { nd = d; near = h; }
    }
    this.attackers = hunters; this.heat = Math.max(0, this.heat - dt * 0.16);
    const goal = c.alive === false ? 0 : clamp((c.seen || 0) * 0.35 + hunters * 0.32 + afraid * 0.1 + (c.hurt || 0) * 0.4 + this.heat * 0.6 + (sim.alarm ? 0.1 : 0), 0, 1);
    this.fight += (goal - this.fight) * (1 - Math.exp(-dt * (goal > this.fight ? 2.2 : 0.28)));
    this.peak = Math.max(this.fight, this.peak - dt * 0.02);
    if (this.peak > 0.6 && this.fight < 0.24 && goal < 0.1) { this.release = 1; this.peak = 0; }
    this.release = Math.max(0, this.release - dt / 14);
    const hidden = near && near.alert < 0.4 && (c.seen || 0) < 0.15 && this.fight < 0.3 && nd < 9.5, close = hidden ? clamp(1 - (nd - 2) / 7.5, 0, 1) * (0.55 + 0.45 * Math.max(c.dim || 0, clamp(1 - (c.speed || 0) / 6, 0, 1))) : 0;
    this.stalk += (close - this.stalk) * (1 - Math.exp(-dt * (close > this.stalk ? 0.9 : 0.6)));
    this.prey = nd < 9.5 ? near : null; this.preyDistance = nd; return this;
  }
}
