// Long, seamless material: singers, bowed steel, room tones and the echoes of rooms.
// Everything periodic is built from whole numbers of cycles, so the end meets the start exactly.
import { TAU, Sound, Svf, glide, lerp, makePink, wander, loopFade, smooth } from './core.js';
import { renderTract, VOWELS as V } from './tract.js';
import { normal } from './voices.js';

const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
export const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// One singer holding one note for `T` seconds, never quite still.
//   hum: lips closed, close to the ear. open: between "oo" and "ah". worn: a mind being used, overtones moving in the throat.
export function singer(sr, rng, { midi, kind = 'hum', T = 6 }) {
  const f = hz(midi), low = midi < 52, drift = wander(rng, T, 0.2, 0.9), deep = wander(rng, T, 0.15, 0.5), air = wander(rng, T, 0.2, 1.2), shape = wander(rng, T, 0.16, 0.4, 3);
  const turns = Math.round((4.7 + rng() * 0.8) * T), vib = kind === 'worn' ? 0.0012 : low ? 0.0035 : 0.0055;
  const f0 = (t) => f * (1 + drift(t) * 0.0014 + Math.sin(TAU * turns * t / T) * vib * (0.55 + 0.45 * deep(t)));
  const size = { hum: 0.96, open: 1.02, worn: 0.88 }[kind] * (midi > 60 ? 1.1 : 1) * (0.97 + rng() * 0.06);
  const overtone = [5, 6, 7, 8, 9, 8, 6, 7].slice(0, 6), forms = {
    hum: (t) => mix(V.m, V.u, 0.35 + 0.25 * shape(t)),
    open: (t) => { const k = 0.5 + 0.42 * shape(t), v = k < 0.5 ? mix(V.u, V.O, k * 2) : mix(V.O, V.a, k * 2 - 1); return [Math.max(v[0], f * 1.02 / size), v[1], v[2]]; }, // singers open the jaw to follow a high note
    worn: (t) => { const x = (t / T) * overtone.length, i = Math.floor(x) % overtone.length, k = smooth((x % 1) * 2.5 - 1.5); return [330, f * lerp(overtone[i], overtone[(i + 1) % overtone.length], k) / size, 2700]; },
  };
  const x = renderTract({ sr, dur: T, rng, loop: true, f0, size, formants: forms[kind], voice: (t) => 1 + 0.12 * air(t), breath: (t) => ({ hum: 0.12, open: 0.3, worn: 0.5 })[kind] * (1 + 0.4 * air(t)), tilt: { hum: 900, open: 1900, worn: 3600 }[kind], oq: { hum: 0.8, open: 0.68, worn: 0.45 }[kind], narrow: { hum: 1.1, open: 1.25, worn: 0.62 }[kind] });
  return [normal(x, 0.5)];
}

// Bowed metal and gut. `notes` are midi numbers that may sit a hair apart: the beating is the tension.
export function bowed(sr, rng, { notes, T = 7, bright = 1, body = [[210, 4, 1], [430, 5, 0.9], [820, 5, 0.55], [1500, 4, 0.3], [2700, 3, 0.16]] }) {
  const n = Math.round(T * sr), left = new Float32Array(n), right = new Float32Array(n);
  notes.forEach((m, vi) => {
    const cycles = Math.round(hz(m) * T), press = wander(rng, T, 0.2, 1.1), slide = wander(rng, T, 0.15, 0.4), trem = Math.round((6 + rng() * 2.5) * T), noise = new Float32Array(n), bank = body.map(([f, q, g]) => ({ f: new Svf(sr).set(f, q), g })), out = new Float32Array(n);
    for (let i = 0; i < n; i++) noise[i] = rng() * 2 - 1;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      const t = i / sr, ph = (cycles * t / T + slide(t) * 0.35 + 0.008 * cycles / hz(m) * Math.sin(TAU * trem * t / T)) % 1, p = ph < 0 ? ph + 1 : ph, e = 0.7 + 0.3 * press(t);
      const saw = p < 0.93 ? 1 - 2 * p / 0.93 : -1 + 2 * (p - 0.93) / 0.07, x = saw * e + noise[i] * 0.35 * (p > 0.86 ? 1.6 : 0.35) * bright; let y = 0;
      for (const b of bank) { b.f.step(x); y += b.f.bp * b.g; }
      if (pass) out[i] = y;
    }
    const pan = notes.length > 1 ? vi / (notes.length - 1) : 0.5;
    for (let i = 0; i < n; i++) { left[i] += out[i] * Math.cos(pan * 1.2 + 0.18); right[i] += out[i] * Math.sin(pan * 1.2 + 0.18); }
  });
  return pair(left, right, 0.5);
}

// The floor of the world: low partials that come and go one at a time.
export function deep(sr, rng, { root = 36.71, ratios = [1, 2, 3, 4, 5, 7], T = 12 }) {
  const n = Math.round(T * sr), left = new Float32Array(n), right = new Float32Array(n);
  ratios.forEach((r, i) => {
    const c = Math.round(root * r * T), c2 = c + 1 + (i % 2), swell = wander(rng, T, 0.09, 0.3, 3), a = 0.8 / Math.pow(r, 0.7), p = rng();
    for (let k = 0; k < n; k++) { const t = k / n, e = a * Math.pow(Math.max(0, 0.5 + 0.5 * swell(k / sr)), 1.6); left[k] += Math.sin(TAU * (c * t + p)) * e; right[k] += Math.sin(TAU * (c2 * t + p)) * e; }
  });
  return pair(left, right, 0.5);
}

function pair(l, r, to) { let p = 1e-9; for (let i = 0; i < l.length; i++) p = Math.max(p, Math.abs(l[i]), Math.abs(r[i])); for (let i = 0; i < l.length; i++) { l[i] *= to / p; r[i] *= to / p; } return [l, r]; }

// ---- room tones ----
// A bed is a few layers of moving noise and hum. Left and right are separate takes, so it is wide without tricks.
const wash = (type, f, q, gain, o = {}) => ({ type, f, q, gain, ...o });
const BEDS = {
  lab: { layers: [wash('lp', 260, 0.7, 0.7, { pink: 1 }), wash('bp', 1900, 0.5, 0.035)], hums: [[100, 0.05], [200, 0.032], [300, 0.014], [400, 0.02], [1200, 0.003]], bubbles: [26, 260, 900, 0.05] },
  quarters: { layers: [wash('lp', 190, 0.7, 0.8, { pink: 1 }), wash('bp', 520, 0.6, 0.09, { pink: 1, move: 0.2 })], hums: [[50, 0.06], [100, 0.03]] },
  engine: { layers: [wash('lp', 240, 0.8, 1, { pink: 1, move: 0.15 }), wash('bp', 700, 0.7, 0.28, { pink: 1, move: 0.3 }), wash('hp', 3200, 0.7, 0.02, { move: 0.5 })], hums: [[37, 0.16], [74, 0.12], [111, 0.06], [222, 0.03]] },
  engine_dead: { layers: [wash('lp', 130, 0.7, 0.5, { pink: 1 })], hums: [] },
  hold: { layers: [wash('lp', 150, 0.8, 0.9, { pink: 1, move: 0.4 }), wash('bp', 420, 0.9, 0.22, { pink: 1, move: 0.9, slow: 0.35 })], hums: [], bubbles: [34, 170, 700, 0.07] },
  weather: { layers: [wash('lp', 200, 0.7, 0.8, { pink: 1, move: 0.5 }), wash('bp', 480, 1.6, 0.6, { pink: 1, move: 0.8, sweep: 1.1, slow: 0.25 }), wash('hp', 2600, 0.7, 0.1, { move: 0.35 }), wash('bp', 5200, 0.6, 0.06, { move: 0.5 })], hums: [], drops: 420 },
  bridge: { layers: [wash('lp', 170, 0.7, 0.7, { pink: 1, move: 0.4 }), wash('bp', 330, 2, 0.3, { pink: 1, move: 0.8, sweep: 0.8, slow: 0.2 }), wash('bp', 3300, 0.6, 0.03, { move: 0.4 })], hums: [[60, 0.05], [120, 0.03], [840, 0.0025]], drops: 90 },
  moonpool: { layers: [wash('lp', 110, 0.8, 1, { pink: 1, move: 0.4 }), wash('bp', 360, 0.8, 0.2, { pink: 1, move: 0.9, slow: 0.22 })], hums: [[36.7, 0.1], [55, 0.05]], bubbles: [24, 150, 600, 0.06] },
  trench: { layers: [wash('lp', 80, 0.9, 1.1, { pink: 1, move: 0.5, slow: 0.12 }), wash('bp', 210, 1.2, 0.16, { pink: 1, move: 0.9, sweep: 0.5, slow: 0.15 })], hums: [[29, 0.12], [43.5, 0.05]] },
};
export const BED_NAMES = Object.keys(BEDS);

export function bed(sr, rng, { theme, T = 11 }) {
  const over = Math.round(1.5 * sr), n = Math.round(T * sr) + over, def = BEDS[theme] || BEDS.lab;
  return [0, 1].map(() => {
    const out = new Float32Array(n);
    for (const l of def.layers) {
      const f = new Svf(sr), src = l.pink ? makePink(rng) : () => rng() * 2 - 1, slow = l.slow || 0.5, am = wander(rng, T, slow * 0.5, slow * 1.6, 4), fm = wander(rng, T, slow * 0.4, slow * 1.2, 3); let a = 1;
      for (let i = 0; i < n; i++) { if (i % 64 === 0) { const t = i / sr; f.set(l.f * Math.pow(2, (l.sweep || 0.15) * fm(t)), l.q); a = l.gain * Math.max(0.05, 1 + (l.move || 0.08) * am(t)); } f.step(src()); out[i] += f[l.type] * a; }
    }
    for (const [f, g] of def.hums) { const c = Math.round(f * T) / T, p = rng() * TAU, am = wander(rng, T, 0.1, 0.4, 3); for (let i = 0; i < n; i++) out[i] += Math.sin(TAU * c * i / sr + p) * g * (1 + 0.25 * am(i / sr)); }
    const s = new Sound(1, sr, rng() * 4e9); s.out = out;
    if (def.bubbles) { const [count, lo, hi, gain] = def.bubbles; s.bubbles({ span: T, count, lo, hi, gain, len: 0.07, rise: 1 }); }
    if (def.drops) for (let i = 0; i < def.drops; i++) s.noise({ at: rng() * T, dur: 0.012 + rng() * 0.02, f0: glide(700, 4200, rng()), q: 2.5, gain: 0.12 * rng(), attack: 0.0008 });
    return loopFade(out, over);
  });
}

// ---- echoes ----
const ROOMS = { lab: [1.1, 5200, 0.012], quarters: [0.6, 3400, 0.006], engine: [1.9, 2600, 0.018], hold: [3.4, 1900, 0.035], weather: [1.5, 2400, 0.05], bridge: [0.8, 4200, 0.008], moonpool: [3.8, 2300, 0.03], trench: [4.2, 900, 0.04] };
export const ROOM_LENGTH = (theme) => (ROOMS[theme] || ROOMS.lab)[0];

// Noise that dies away, high tones first, with a few early reflections in front. Steel rooms also ring a little.
export function echo(sr, rng, { theme }) {
  const [t60, bright, gap] = ROOMS[theme] || ROOMS.lab, n = Math.round((t60 * 0.95 + gap) * sr), pre = Math.round(gap * sr);
  const out = [0, 1].map(() => {
    const x = new Float32Array(n), f = new Svf(sr);
    for (let i = pre; i < n; i++) { const u = (i - pre) / (n - pre); if ((i - pre) % 64 === 0) f.set(bright * Math.pow(0.14, u) + 90, 0.6); x[i] = f.step(rng() * 2 - 1) * Math.pow(0.001, ((i - pre) / sr) / t60) * Math.min(1, (i - pre) / (0.02 * sr)) * (1 - u); }
    for (let e = 0; e < 9; e++) { const i = Math.round(pre * (0.4 + e * 0.35) + rng() * 0.03 * sr); if (i < n) x[i] += (rng() < 0.5 ? -1 : 1) * 1.6 / (1 + e * 0.5); }
    return x;
  });
  let e = 0; for (const c of out) for (const v of c) e += v * v;
  const g = 1 / Math.sqrt(e / 2); for (const c of out) for (let i = 0; i < n; i++) c[i] *= g;
  return out;
}

// A little waltz on somebody's radio, three rooms away: band-limited, warbling, half in static.
export function radioTune(sr, rng) {
  const T = 13, s = new Sound(T, sr, rng() * 4e9), beat = 0.52, keyNote = 57 + Math.floor(rng() * 4), tune = [[0, 7, 2], [2, 9, 1], [3, 12, 3], [6, 11, 2], [8, 9, 1], [9, 7, 3], [12, 5, 2], [14, 9, 1], [15, 7, 2], [17, 4, 1], [18, 5, 3], [21, 0, 3]], bass = [0, 0, -5, 0, 5, -5, -5, 0];
  const tone = (at, m, d, g) => { let ph = rng(); const f = hz(keyNote + m); s.layer(at, d, (i, u) => { const t = at + i / sr; ph += f * (1 + 0.007 * Math.sin(TAU * 0.8 * t) + 0.003 * Math.sin(TAU * 5.8 * t)) / sr; return (Math.sin(TAU * ph) + 0.5 * Math.sin(TAU * 2 * ph) + 0.3 * Math.sin(TAU * 3 * ph)) * g * Math.min(1, u * 14) * Math.pow(1 - u, 0.6); }); };
  for (const [b, m, d] of tune) tone(0.3 + b * beat, m + 12, d * beat * 0.98, 0.3);
  bass.forEach((m, bar) => { tone(0.3 + bar * 3 * beat, m, beat * 0.8, 0.3); for (const k of [1, 2]) for (const c of [4, 7]) tone(0.3 + (bar * 3 + k) * beat, m + c, beat * 0.4, 0.1); });
  s.noise({ dur: T, f0: 1800, q: 0.5, gain: 0.1, shape: 0, attack: 0.5, flutter: 0.8, rate: 12 });
  s.filter('hp', 420).filter('lp', 1900);
  const n = s.out.length; for (let i = 0; i < n; i++) s.out[i] *= smooth(i / sr / 1.5) * smooth((n - i) / sr / 2.5);
  return s.drive(1.4).done(0.2);
}
