import { clamp, dist } from './util.js';
import { throat, HUMMERS } from './people.js';

// Sounds that last as long as something is true: dragging, swimming, burning, engines, breath, hearts.
export class Body {
  constructor(ctx, player, mixer, mouths, bank) { this.ctx = ctx; this.player = player; this.mixer = mixer; this.mouths = mouths; this.bank = bank; this.reset(); }
  reset() { this.burn = 0; this.torch = new Map(); this.under = 0; this.breathAt = 0; this.breathOut = false; this.heartAt = 0; this.preyAt = 0; this.alarmFor = 0; this.struggleAt = 0; this.humAt = 0; this.feastAt = 0; this.pull = null; }
  dive(depth = 1) { this.under = Math.max(this.under, depth); } // going into a mind
  burned(amount) { this.burn = Math.min(1.2, this.burn + amount * 2.2); }
  torched(id, x, y, len) { this.torch.set(id, { x, y, len, until: this.ctx.currentTime + 0.18 }); }

  frame(sim, mood, dt) {
    const now = this.ctx.currentTime, c = sim.creature;
    this.moving(c, dt); this.machines(sim, now, dt); this.heads(sim, mood, now, dt); this.taken(sim, c, now); this.hummers(sim, mood, now);
    if (this.pull && !c.thread) { this.pull.stop(0.06); this.pull = null; }
    if (c.feast > 0 && c.alive && now > this.feastAt) { this.feastAt = now + 0.57; this.player.play('heart', { strip: 'near', gain: 1.1, rate: 0.82, prio: 4 }); this.player.play('pound', { strip: 'music', gain: 0.4, rate: 1.1, wet: 0.3, prio: 3 }); } // the pulse of a feast
    this.player.sweep();
  }

  moving(c, dt) {
    if (!c.alive || c.hidden) return;
    const v = clamp((c.speed || 0) / 11, 0, 1.4), at = { x: c.x, y: c.y };
    if (c.inWater) this.player.want('swim', 'swim', { ...at, gain: 0.15 + v, rate: 0.75 + v * 0.45, ease: 0.15 });
    else if (v > 0.1) this.player.want('drag', 'slither', { ...at, gain: Math.pow(v, 1.4) * (0.35 + 0.65 * (c.grip ?? 1)), rate: 0.72 + v * 0.5 + (c.mass || 3) * -0.012, ease: 0.07 });
    if (this.burn > 0.03) this.player.want('burn', 'burn', { ...at, gain: Math.min(1, this.burn), rate: 0.9 + this.burn * 0.2, ease: 0.05 });
    this.burn = Math.max(0, this.burn - dt * 2.2);
  }

  machines(sim, now, dt) {
    for (const z of sim.hazards || []) if (z.active) this.player.want('hz' + z.id, z.type === 'flame' ? 'flame_loop' : z.type === 'spark' ? 'arc_loop' : 'steam_loop', { x: z.x, y: z.y, wall: true, gain: z.type === 'spark' ? 2 : 1 });
    for (const [id, f] of this.torch) { if (now > f.until) this.torch.delete(id); else this.player.want('torch' + id, 'flame_loop', { x: f.x, y: f.y, gain: 1.2, rate: 1.25, ease: 0.04, wall: true }); }
    for (const m of sim.movers || []) { const v = Math.hypot(m.vx || 0, m.vy || 0); if (m.on && v > 0.05) this.player.want('mv' + m.id, 'crane_loop', { x: m.x, y: m.y, rate: 0.7 + v * 0.09, reach: 1.5, ease: 0.25 }); }
    for (const r of sim.rovs || []) if (!r.broken && r.state !== 'down' && r.state !== 'idle') { const v = Math.hypot(r.vx || 0, r.vy || 0); this.player.want('rov' + r.id, 'crane_loop', { x: r.x, y: r.y, gain: 0.3 + v * 0.12, rate: 1.7 + v * 0.12, cut: 1500, reach: 1.3, ease: 0.12 }); }
    for (const w of sim.waters || []) if (w.shock > 0) this.player.want('shock' + w.id, 'arc_loop', { x: clamp(this.player.ear.x, w.x0, w.x1), y: w.level, gain: 3.5, reach: 2, wet: 0.4 });
    let arcs = 0; for (const l of sim.lamps || []) if (l.kind === 'arc' && l.level > 0.5 && !l.broken && arcs < 2 && dist(l.x, l.y, this.player.ear.x, this.player.ear.y) < 14) { arcs++; this.player.want('arc' + l.id, 'arc_loop', { x: l.x, y: l.y }); }
    // An alarm is a shock for a few seconds and then a fact of life.
    this.alarmFor = sim.alarm ? this.alarmFor + dt : 0;
    if (sim.alarm && this.alarmFor > 0.01) { const a = (sim.devices || []).find((d) => d.type === 'alarm'); this.player.want('alarm', 'alarm', { ...(a ? { x: a.x, y: a.y, reach: 4 } : {}), gain: this.alarmFor < 7 ? 1 : 0.32, cut: this.alarmFor < 7 ? 2600 : 900, wet: 0.5, ease: 0.6, strip: 'ambience' }); }
  }

  // Inside somebody's head: the world is behind glass, their breath and heart are close.
  heads(sim, mood, now, dt) {
    const ctl = sim.control || {}, h = ctl.mode === 'host' && sim.byId ? sim.byId(ctl.id) : null, wet = sim.creature.inWater && ctl.mode === 'body', suit = !!sim.playAs;
    this.under = Math.max(0, this.under - dt / 2.4);
    const deepNow = h ? (suit ? 0.4 : 0.36) + this.under * 0.55 : wet ? 0.44 : 0;
    this.mixer.drown(deepNow, h && !suit ? 0.22 + this.under * 0.5 : wet ? 0.2 : 0, h || wet ? 0.05 : 0.14);
    this.bend = h && !suit ? 0.988 - this.under * 0.02 : 1;
    if (h && h.alive) {
      const fear = clamp(Math.max(h.fear || 0, mood.fight) + (Math.abs(h.vx) > 3 ? 0.35 : 0), 0, 1);
      if (now > this.breathAt) {
        this.breathOut = !this.breathOut; const kind = this.breathOut ? 'breath_out' : 'breath_in', who = throat(h), sound = this.bank.ask({ key: `cry-${kind}-${who.id}`, type: 'cry', kind, who, rate: 22050, group: 'people' }, 97);
        if (sound) this.player.play('breath', { sound, loud: suit ? -29 : -33, strip: 'near', pan: 0, rate: (0.92 + fear * 0.4) * (0.97 + Math.random() * 0.06), prio: 4, cut: suit ? 1500 : 0 });
        this.breathAt = now + (this.breathOut ? 2.6 - fear * 1.7 : 1.5 - fear * 0.75) * (0.92 + Math.random() * 0.16);
      }
      if (now > this.heartAt) { this.player.play('heart', { strip: 'near', gain: 0.32 + fear * 0.55, pan: -0.08, prio: 3, rate: 1 + fear * 0.12 }); this.heartAt = now + 60 / (62 + fear * 74); }
    } else { this.breathAt = Math.min(this.breathAt, now + 0.5); this.preyHeart(sim, mood, now); }
  }
  // Close to someone who does not know: you hear what is about to stop.
  preyHeart(sim, mood, now) {
    const p = mood.prey; if (!p || mood.stalk < 0.3 || now < this.preyAt || !p.alive) return;
    const near = clamp(1 - (mood.preyDistance - 1.5) / 5.5, 0, 1); if (near <= 0) { this.preyAt = now + 0.3; return; }
    this.player.play('heart', { x: p.x, y: p.y - 1.2, gain: (0.25 + near * 0.75) * mood.stalk, rate: 1.06 + (p.fear || 0) * 0.1, wet: 0.1, prio: 2 }); this.preyAt = now + 60 / (66 + near * 18 + (p.fear || 0) * 66);
  }
  // Somebody held in the air keeps shouting, in their own time.
  taken(sim, c, now) {
    if (c.grab?.kind !== 'human') { this.struggleAt = now + 1.3 + Math.random(); return; }
    const h = sim.byId?.(c.grab.id); if (!h?.alive || now < this.struggleAt) return;
    this.mouths.cry(h, Math.random() < 0.55 ? 'held' : 'gasp', { gain: 0.8 }); this.struggleAt = now + 1.4 + Math.random() * 1.8;
  }
  // A few people aboard know the tune. Four notes, and then nine seconds of nothing.
  hummers(sim, mood, now) {
    if (now < this.humAt || mood.fight > 0.2) return; this.humAt = now + 1;
    for (const h of sim.humans || []) {
      if (!HUMMERS.has(h.id) || !h.alive || h.gone || h.host || h.held || h.alert > 0.4 || h.bark || dist(h.x, h.y, this.player.ear.x, this.player.ear.y) > 20) continue;
      const who = throat(h), sound = this.bank.ask({ key: `cry-tune-${who.id}`, type: 'cry', kind: 'tune', who, rate: 22050, group: 'people' }, 60); if (!sound) continue;
      this.player.play('tune-' + h.id, { sound, loud: -27, x: h.x, y: h.y - 1.4, strip: 'voices', wet: 0.4, wall: 800, reach: 1.7, cut: h.kind === 'suit' ? 1100 : 2600, prio: 3 }); this.humAt = now + sound.buffer.duration + 9; return;
    }
  }
}
