import { CATALOG } from './dsp/catalog.js';
import { Bank } from './bank.js';
import { clamp } from './dsp/core.js';
import { ramp } from './mixer.js';

const MAX = 26, FAR = 30;

// Places sounds in the ship: how far, which side, behind which wall. Also decides who is allowed to speak at all.
export class Player {
  constructor(ctx, mixer, bank) { this.ctx = ctx; this.mixer = mixer; this.bank = bank; this.live = []; this.loops = new Map(); this.gaps = {}; this.ear = { x: 0, y: 0, hx: 0, hy: 0 }; this.sim = null; }

  // The ear hangs where the camera looks; walls are judged from the body or the person being worn.
  listen(sim) {
    this.sim = sim; const c = sim.camera || sim.creature, id = sim.control?.mode !== 'body' ? sim.control?.id : null, h = id && sim.byId ? sim.byId(id) : null;
    this.ear.x = c.x; this.ear.y = c.y; this.ear.hx = h ? h.x : sim.creature.x; this.ear.hy = h ? h.y - 1.4 : sim.creature.y;
  }
  where(x, y, reach = 1) {
    if (x === undefined || !this.sim) return { near: 1, pan: 0, d: 0 };
    const dx = x - this.ear.x, dy = y - this.ear.y, d = Math.hypot(dx, dy * 1.2) / reach;
    return { near: d > FAR ? 0 : (1 / (1 + Math.pow(d / 7.5, 2))) * clamp((FAR - d) / 8, 0, 1), pan: clamp(dx / 13, -0.85, 0.85), d };
  }
  muffled(x, y) { try { return this.sim?.blocked ? this.sim.blocked(x, y, this.ear.hx, this.ear.hy) : false; } catch { return false; } }

  // name: a catalogue sound, or pass `sound` (from the bank) with `loud`.
  // gain, rate, wet (share sent to the echo), strip, prio, gap (seconds before the same name may sound again), wall (check walls), reach (carries further), delay
  play(name, o = {}) {
    const now = this.ctx.currentTime, key = o.key || name;
    if (o.gap && now < (this.gaps[key] || 0)) return null;
    const at = this.where(o.x, o.y, o.reach); if (at.near < 0.012) return null;
    const sound = o.sound || this.bank.pick(name); if (!sound) return null;
    if (o.gap) this.gaps[key] = now + o.gap;
    let gain = Bank.gain(sound, o.loud ?? CATALOG[name]?.loud ?? -24) * at.near * (o.gain ?? 1), cut = at.d > 6 ? 16000 * Math.pow(0.9, at.d - 6) : 0;
    if (o.wall && this.muffled(o.x, o.y)) { gain *= 0.6; cut = Math.min(cut || 20000, o.wall === true ? 900 : o.wall); }
    if (o.cut) cut = Math.min(cut || 20000, o.cut);
    if (!this.room(o.prio ?? 1, gain)) return null;
    const v = this.wire(sound, { ...o, gain, pan: o.pan ?? at.pan, cut, start: now + (o.delay || 0) });
    v.prio = o.prio ?? 1; v.loudness = gain; this.live.push(v); return v;
  }
  // Makes space by ending the least important voice, or refuses.
  room(prio, gain) {
    if (this.live.length < MAX) return true;
    let worst = null; for (const v of this.live) if (!worst || v.prio < worst.prio || (v.prio === worst.prio && v.loudness < worst.loudness)) worst = v;
    if (worst.prio > prio || (worst.prio === prio && worst.loudness > gain)) return false;
    worst.stop(0.03); this.live = this.live.filter((v) => v !== worst); return true;
  }
  wire(sound, { gain, pan = 0, cut = 0, rate = 1, wet = 0.25, strip = 'fx', loop = false, start = 0, fade = 0, offset = 0 }) {
    const ctx = this.ctx, src = ctx.createBufferSource(), g = ctx.createGain(), nodes = [src, g]; let tail = src;
    src.buffer = sound.buffer; src.playbackRate.value = rate; src.loop = loop;
    let lp = null; if (cut || loop) { lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut || 18000; lp.Q.value = 0.5; tail.connect(lp); tail = lp; nodes.push(lp); }
    tail.connect(g); tail = g;
    let side = null; if (ctx.createStereoPanner && sound.buffer.numberOfChannels === 1) { side = ctx.createStereoPanner(); side.pan.value = pan; g.connect(side); tail = side; nodes.push(side); }
    tail.connect(this.mixer.strip(strip));
    if (wet && strip !== 'near') { const s = ctx.createGain(); s.gain.value = wet; tail.connect(s); s.connect(this.mixer.send(strip)); nodes.push(s); }
    if (fade) { g.gain.setValueAtTime(0, Math.max(start, ctx.currentTime)); g.gain.setTargetAtTime(gain, Math.max(start, ctx.currentTime), fade / 3); } else g.gain.value = gain;
    const v = { src, g, lp, side, prio: 1, done: false, stop: (t = 0.05) => { try { const now = ctx.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, t / 4); src.stop(now + t + 0.05); } catch { /* already over */ } } };
    src.onended = () => { v.done = true; for (const n of nodes) n.disconnect(); this.live = this.live.filter((q) => q !== v); };
    src.start(Math.max(start, ctx.currentTime), loop ? offset % sound.buffer.duration : 0);
    return v;
  }

  // Loops are wished for every frame. A wish that stops coming fades away by itself.
  want(key, name, { x, y, gain = 1, rate = 1, reach, wet = 0.12, strip = 'fx', cut = 0, wall = false, ease = 0.12, sound = null, loud } = {}) {
    const at = this.where(x, y, reach); let level = at.near * gain, l = this.loops.get(key);
    if (level < 0.015) return;
    if (!l) {
      const s = sound || this.bank.pick(name); if (!s) return;
      if (this.loops.size > 14) return;
      l = this.wire(s, { gain: 0, pan: at.pan, loop: true, wet, strip, rate, cut, offset: Math.random() * 10 }); l.unit = Bank.gain(s, loud ?? CATALOG[name].loud); this.loops.set(key, l);
    }
    if (wall && this.muffled(x, y)) { cut = Math.min(cut || 20000, 700); level *= 0.6; }
    l.seen = true; ramp(this.ctx, l.g.gain, level * l.unit, ease); ramp(this.ctx, l.src.playbackRate, rate, 0.08);
    if (l.side) ramp(this.ctx, l.side.pan, at.pan, 0.08);
    if (l.lp) ramp(this.ctx, l.lp.frequency, cut || Math.max(900, 18000 * Math.pow(0.9, Math.max(0, at.d - 5))), 0.1);
  }
  sweep() { for (const [k, l] of this.loops) { if (!l.seen) { l.stop(0.35); this.loops.delete(k); } l.seen = false; } }
  silence(time = 0.2) { for (const v of this.live) v.stop(time); for (const l of this.loops.values()) l.stop(time); this.live = []; this.loops.clear(); }
}
