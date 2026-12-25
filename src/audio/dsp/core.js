// Small offline synthesis kit. Pure arithmetic on Float32Arrays: runs in a worker, on the page or in Node.
import { makeRng } from '../../sim/rng.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const glide = (a, b, t) => a * Math.pow(b / a, t); // even steps in pitch
export const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
export const db = (d) => Math.pow(10, d / 20);
export const semis = (n) => Math.pow(2, n / 12);
export { makeRng };

export function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}

// State variable filter (trapezoidal), safe to sweep at any speed. Read .lp .bp .hp after step().
export class Svf {
  constructor(sr) { this.sr = sr; this.a = 0; this.b = 0; this.lp = this.bp = this.hp = 0; }
  set(f, q) { this.g = Math.tan(Math.PI * clamp(f, 10, this.sr * 0.46) / this.sr); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); return this; }
  step(x) {
    const hp = (x - (this.g + this.k) * this.a - this.b) * this.d, v1 = this.g * hp, bp = v1 + this.a;
    this.a = bp + v1;
    const v2 = this.g * bp, lp = v2 + this.b;
    this.b = lp + v2;
    this.lp = lp; this.bp = bp * this.k; this.hp = hp;
    return lp;
  }
}

export function makePink(rng) {
  let a = 0, b = 0, c = 0;
  return () => {
    const w = rng() * 2 - 1;
    a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913;
    return (a + b + c + w * 0.1848) * 0.22;
  };
}

// Frequency ratios, decay (seconds to -60 dB for the lowest mode) and how quickly high modes die.
const MATERIALS = {
  plate: { ratios: [1, 1.47, 1.83, 2.21, 2.77, 3.36, 3.91, 4.63, 5.48, 6.31, 7.6, 8.9, 10.7, 12.9], t60: 1.5, fall: 0.62, tilt: 0.55 },
  pipe: { ratios: [1, 2.756, 5.404, 8.933, 13.34], t60: 1.8, fall: 0.8, tilt: 0.7 },
  tin: { ratios: [1, 1.31, 1.94, 2.68, 3.1, 4.4, 5.2, 6.9, 8.3], t60: 0.35, fall: 0.5, tilt: 0.3 },
  wood: { ratios: [1, 1.57, 2.14, 2.92, 3.6, 5.1, 6.7], t60: 0.13, fall: 0.6, tilt: 0.8 },
  glass: { ratios: [1, 2.32, 3.1, 4.25, 5.2, 6.63], t60: 0.42, fall: 0.6, tilt: 0.35 },
  flesh: { ratios: [1, 1.6, 2.3], t60: 0.09, fall: 0.8, tilt: 1.4 },
};

// One sound being built up in layers. Every method adds to `out`; times are seconds.
export class Sound {
  constructor(len, sr, seed) { this.sr = sr; this.out = new Float32Array(Math.ceil(len * sr)); this.rng = makeRng(seed); }
  r(a, b) { return a + (b - a) * this.rng(); }
  vary(v, amount) { return v * (1 + (this.rng() * 2 - 1) * amount); }

  // Calls fn(sample index from the start of the layer, 0..1 through it) and adds the result.
  layer(at, dur, fn) {
    const i0 = Math.max(0, Math.round(at * this.sr)), n = Math.round(dur * this.sr), end = Math.min(this.out.length, i0 + n);
    for (let i = i0; i < end; i++) this.out[i] += fn(i - i0, (i - i0) / n);
    return this;
  }

  // A body of low frequency that drops in pitch: the weight in any impact.
  thump({ at = 0, f0 = 120, f1 = 45, dur = 0.3, gain = 1, fast = 5, attack = 0.002, drive = 0 }) {
    let ph = 0; const sr = this.sr, k = 1 + drive;
    return this.layer(at, dur, (i, u) => {
      ph += (f1 + (f0 - f1) * Math.exp(-u * fast * 3)) / sr;
      const e = Math.min(1, i / (attack * sr)) * Math.pow(1 - u, 2.2), top = (1 - u) * (1 - u), s = (Math.sin(TAU * ph) + (0.5 * Math.sin(TAU * 2 * ph) + 0.28 * Math.sin(TAU * 3 * ph)) * top) * 0.8; // the overtones are what a phone can play
      return (drive ? Math.tanh(s * k) / Math.tanh(k) : s) * e * gain;
    });
  }

  // Filtered noise. The filter glides f0 -> fm -> f1. `shape` > 1 falls faster.
  noise({ at = 0, dur = 0.2, gain = 1, type = 'bp', f0 = 1000, f1 = f0, fm = null, q = 0.8, attack = 0.003, shape = 2.5, pink = false, flutter = 0, rate = 30 }) {
    const f = new Svf(this.sr), src = pink ? makePink(this.rng) : () => this.rng() * 2 - 1, sr = this.sr, a = Math.max(1, attack * sr);
    let am = 1, goal = 1;
    return this.layer(at, dur, (i, u) => {
      if (i % 16 === 0) {
        f.set(fm ? (u < 0.5 ? glide(f0, fm, u * 2) : glide(fm, f1, u * 2 - 1)) : glide(f0, f1, u), q);
        if (flutter && this.rng() < (rate * 16) / sr) goal = 1 - flutter * this.rng();
        am += (goal - am) * 0.12;
      }
      f.step(src());
      const tail = Math.pow(1 - u, shape), e = i < a ? 0.5 - 0.5 * Math.cos(Math.PI * i / a) : 1;
      return f[type] * e * tail * am * gain;
    });
  }

  // Ringing body: a set of decaying sines. `hard` 0..1 is how sharp the blow is.
  ring({ at = 0, f = 300, material = 'plate', gain = 1, size = 1, damp = 1, hard = 0.6, spread = 0.03, modes = null }) {
    const m = MATERIALS[material], sr = this.sr, attack = lerp(0.004, 0.0003, hard) * sr, i0 = Math.max(0, Math.round(at * sr));
    for (const ratio of modes || m.ratios) {
      const hz = f * ratio * (1 + (this.rng() - 0.5) * 2 * spread);
      if (hz > sr * 0.45) continue;
      const t60 = (m.t60 * size * damp) / Math.pow(ratio, m.fall), n = Math.min(this.out.length - i0, Math.round(t60 * sr * 1.15));
      const amp = (gain * this.r(0.5, 1) * Math.pow(hard * 0.7 + 0.3, Math.log2(ratio) * 0.5)) / Math.pow(ratio, m.tilt), dec = Math.pow(0.001, 1 / (t60 * sr));
      const cr = Math.cos(TAU * hz / sr), sn = Math.sin(TAU * hz / sr); let re = 0, im = 1, e = amp;
      const ph = this.rng() * TAU; re = Math.sin(ph) * 0.3; im = Math.sqrt(1 - re * re);
      for (let i = 0; i < n; i++) {
        const nr = re * cr + im * sn; im = im * cr - re * sn; re = nr;
        const fade = i > n - 64 ? (n - i) / 64 : 1;
        this.out[i0 + i] += re * e * (i < attack ? i / attack : 1) * fade; e *= dec;
      }
    }
    return this;
  }

  // Air bubbles closing in liquid: short sines that rise as they die. They are what makes a sound wet.
  bubbles({ at = 0, span = 0.2, count = 8, lo = 300, hi = 1600, gain = 0.4, len = 0.03, rise = 0.6 }) {
    for (let b = 0; b < count; b++) {
      const t = at + span * Math.pow(this.rng(), 1.4), f = glide(lo, hi, this.rng()), d = len * this.r(0.6, 1.8) * Math.sqrt(700 / f), amp = gain * this.r(0.25, 1) * Math.pow(lo / f, 0.35);
      let ph = 0; const up = rise * this.r(0.2, 1), sr = this.sr;
      this.layer(t, d * 3, (i, u) => { ph += (f * (1 + up * u)) / sr; return Math.sin(TAU * ph) * Math.min(1, i / (sr * 0.0012)) * Math.exp(-u * 6.5) * (1 - u) * amp; });
    }
    return this;
  }

  // Wet tissue: noise pushed through a resonance that jumps about, in sticky little grains.
  squelch({ at = 0, dur = 0.25, gain = 0.6, lo = 250, hi = 1500, rate = 45, q = 3.5 }) {
    const f = new Svf(this.sr), pink = makePink(this.rng), sr = this.sr; let hz = lo, goal = hi, am = 0, amGoal = 1;
    return this.layer(at, dur, (i, u) => {
      if (i % 16 === 0) {
        if (this.rng() < (rate * 16) / sr) { goal = glide(lo, hi, this.rng()); amGoal = this.rng() < 0.35 ? 0.05 : this.r(0.4, 1); }
        hz += (goal - hz) * 0.16; am += (amGoal - am) * 0.2; f.set(hz, q);
      }
      f.step(pink());
      return f.bp * am * gain * 3 * Math.min(1, u * 14) * Math.pow(1 - u, 1.3);
    });
  }

  // Stick and slip: a train of small jerks that rings a body. Creaks, groans, squeals, bows.
  friction({ at = 0, dur = 1, rate = (u) => 40, amp = (u) => Math.sin(Math.PI * u), jitter = 0.15, body = [[180, 9, 1], [410, 12, 0.6], [900, 10, 0.3]], gain = 0.5 }) {
    const sr = this.sr, bank = body.map(([f, q, g]) => ({ f: new Svf(sr).set(f, q), g })); let ph = 0, step = 1, kick = 0;
    return this.layer(at, dur, (i, u) => {
      ph += (rate(u) * step) / sr;
      if (ph >= 1) { ph -= 1; step = 1 + (this.rng() - 0.5) * 2 * jitter; kick = this.r(0.6, 1); }
      const x = kick * (1 - ph) * amp(u) - 0.5 * amp(u) * kick; let y = 0;
      for (const b of bank) { b.f.step(x); y += b.f.bp * b.g; }
      return y * gain;
    });
  }

  // Many small events thinning out in time: debris, shards, sparks.
  scatter(count, at, span, fn) { for (let i = 0; i < count; i++) fn(at + span * Math.pow(this.rng(), 1.8), i / count); return this; }

  drive(k) { const o = this.out, n = Math.tanh(k); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k) / n; return this; }
  filter(type, f0, f1 = f0, q = 0.707) {
    const f = new Svf(this.sr), o = this.out;
    for (let i = 0; i < o.length; i++) { if (i % 32 === 0) f.set(glide(f0, f1, i / o.length), q); f.step(o[i]); o[i] = f[type]; }
    return this;
  }
  add(samples, at = 0, gain = 1) { const i0 = Math.round(at * this.sr); for (let i = 0; i < samples.length && i0 + i < this.out.length; i++) if (i0 + i >= 0) this.out[i0 + i] += samples[i] * gain; return this; }

  // Takes `drop` dB out of everything under `f`, so that weight does not eat all the room.
  lighten(f, drop) { const v = new Svf(this.sr).set(f, 0.6), o = this.out, k = 1 - db(-drop); for (let i = 0; i < o.length; i++) o[i] -= v.step(o[i]) * k; return this; }
  // A few feedback delays: gives a sound a small space of its own.
  room({ mix = 0.2, time = 0.5, size = 1, damp = 0.4 }) {
    const o = this.out, sr = this.sr, lines = [0.0297, 0.0371, 0.0411, 0.0437].map((d) => ({ b: new Float32Array(Math.round(d * size * sr)), i: 0, lp: 0 }));
    const g = lines.map((l) => Math.pow(0.001, l.b.length / sr / time));
    for (let i = 0; i < o.length; i++) {
      const v = lines.map((l) => l.b[l.i]), sum = (v[0] + v[1] + v[2] + v[3]) * 0.5; let wet = 0;
      lines.forEach((l, j) => { l.lp += ((v[j] - sum) * g[j] - l.lp) * (1 - damp); l.b[l.i] = o[i] + l.lp; l.i = (l.i + 1) % l.b.length; wet += v[j]; });
      o[i] += wet * 0.35 * mix;
    }
    return this;
  }
  done(fadeOut = 0.01) { return finish(this.out, this.sr, fadeOut); }
}

// Removes DC and rounds off both ends so that nothing clicks.
export function finish(o, sr, fadeOut = 0.01) {
  let x1 = 0, y1 = 0; const r = 1 - (TAU * 14) / sr;
  for (let i = 0; i < o.length; i++) { const y = o[i] - x1 + r * y1; x1 = o[i]; y1 = y; o[i] = y; }
  const a = Math.min(o.length, Math.round(0.0008 * sr)), b = Math.min(o.length, Math.round(fadeOut * sr));
  for (let i = 0; i < a; i++) o[i] *= i / a;
  for (let i = 0; i < b; i++) o[o.length - 1 - i] *= i / b;
  return o;
}

// Turns a stretch of steady noise into a loop by fading its overhang into its start.
export function loopFade(x, over) {
  const n = x.length - over, out = x.slice(0, n);
  for (let i = 0; i < over; i++) { const k = i / over; out[i] = x[i] * Math.sin(k * Math.PI / 2) + x[n + i] * Math.cos(k * Math.PI / 2); }
  return out;
}

// A slow wander that repeats exactly after `T` seconds: safe inside loops. Roughly -1..1.
export function wander(rng, T, lo, hi, parts = 5) {
  const list = [];
  for (let i = 0; i < parts; i++) { const k = Math.max(1, Math.round(glide(lo, hi, rng()) * T)); list.push([TAU * k / T, rng() * TAU, 1 / Math.sqrt(parts / 1.6)]); }
  return (t) => { let v = 0; for (const [w, p, a] of list) v += Math.sin(w * t + p) * a; return v; };
}
