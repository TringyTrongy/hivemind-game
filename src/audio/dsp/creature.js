// The colony itself: wet, close, never sharp. Water and breath instead of gore.
import { Sound, TAU, glide, lerp, smooth, semis, Svf } from './core.js';
import { renderTract, keys, VOWELS as V } from './tract.js';
import { normal } from './voices.js';

const make = (len, sr, rng) => new Sound(len, sr, rng() * 4e9);
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// Several throats at once, not quite human: ratios are not a chord, the mouths move together.
function shriek(sr, rng, { dur, f, ratios = [1, 1.41, 1.89], bend, rough = 0.4, from = V.i, to = V.a, size = 0.8, breath = 0.6 }) {
  const s = make(dur, sr, rng);
  for (const r of ratios) s.add(renderTract({ sr, dur, rng, size: size * (0.9 + rng() * 0.2), tilt: 4500, oq: 0.5, narrow: 1.5, jitter: 0.02, rough, breath, f0: (t) => f * r * bend(t / dur) * (1 + 0.03 * Math.sin(TAU * (6 + r) * t)), voice: (t) => Math.min(1, t / 0.02) * Math.pow(1 - t / dur, 1.1), formants: (t) => mix(from, to, t / dur) }), 0, 1 / ratios.length);
  normal(s.out); return s;
}

export const CREATURE_SOUNDS = {
  // A tendril taking hold: a small soft suction. Heard thousands of times, so it is mostly low and very short.
  grip: (sr, rng) => {
    const s = make(0.16, sr, rng), f = s.r(110, 190);
    s.thump({ f0: f * 1.5, f1: f * 0.7, dur: s.r(0.05, 0.09), gain: 0.55, attack: 0.004 });
    s.noise({ dur: s.r(0.03, 0.06), f0: s.r(500, 900), f1: s.r(260, 420), q: 1.6, gain: 0.35, attack: 0.004, pink: true });
    if (rng() < 0.8) s.bubbles({ at: 0.012, span: 0.05, count: 2 + (rng() * 3 | 0), lo: 420, hi: 1500, gain: 0.22, len: 0.018 });
    return s.done(0.03);
  },
  whip: (sr, rng) => {
    const s = make(0.36, sr, rng), d = s.r(0.13, 0.19);
    s.noise({ dur: d, f0: 380, fm: s.r(1500, 2400), f1: 700, q: 1.8, gain: 0.8, attack: d * 0.55, shape: 1.2 });
    s.noise({ dur: d * 1.1, f0: 180, f1: 420, q: 1, gain: 0.5, attack: d * 0.6, shape: 1, pink: true });
    s.noise({ at: d * 0.86, dur: 0.018, type: 'hp', f0: 1800, gain: 0.5, shape: 3 }).thump({ at: d * 0.85, f0: 240, f1: 90, dur: 0.08, gain: 0.6 });
    return s.bubbles({ at: d * 0.9, span: 0.07, count: 5, lo: 500, hi: 2200, gain: 0.25 }).done(0.05);
  },
  // The slap and stretch when the tendril closes on something heavy and warm.
  grab: (sr, rng) => {
    const s = make(0.5, sr, rng);
    s.thump({ f0: s.r(190, 250), f1: 72, dur: 0.14, gain: 0.7, drive: 1 }).noise({ dur: 0.045, f0: 1500, f1: 500, q: 0.8, gain: 0.9, attack: 0.001 });
    s.squelch({ at: 0.01, dur: 0.3, lo: 260, hi: 1300, gain: 0.95, rate: 55 }).bubbles({ at: 0.02, span: 0.22, count: 9, lo: 300, hi: 1500, gain: 0.25 });
    s.friction({ at: 0.06, dur: 0.34, gain: 0.35, jitter: 0.3, rate: (u) => glide(60, 170, u), amp: (u) => Math.sin(Math.PI * u) * 0.8, body: [[310, 5, 1], [720, 6, 0.6]] });
    return s.done(0.05);
  },
  throw: (sr, rng) => {
    const s = make(0.55, sr, rng), d = s.r(0.3, 0.4);
    s.noise({ dur: d, f0: 160, fm: s.r(850, 1300), f1: 260, q: 1.3, gain: 1, attack: d * 0.35, shape: 1.3, pink: true }).noise({ dur: d * 0.7, f0: 700, fm: 2600, f1: 900, q: 1.4, gain: 0.25, attack: d * 0.3 });
    s.thump({ f0: 110, f1: 55, dur: 0.18, gain: 0.3, attack: 0.02 }).friction({ dur: 0.16, gain: 0.3, rate: (u) => glide(190, 60, u), body: [[260, 4, 1], [610, 5, 0.5]] });
    return s.squelch({ dur: 0.12, gain: 0.35 }).done(0.08);
  },
  drop: (sr, rng) => make(0.22, sr, rng).squelch({ dur: 0.14, lo: 220, hi: 800, gain: 0.5 }).bubbles({ span: 0.08, count: 4, lo: 350, hi: 1100, gain: 0.25 }).thump({ f0: 120, f1: 60, dur: 0.08, gain: 0.4 }).done(0.04),
  squelch: (sr, rng) => {
    const s = make(0.45, sr, rng);
    return s.squelch({ dur: s.r(0.28, 0.4), lo: 180, hi: 1500, gain: 0.9, rate: 60 }).bubbles({ span: 0.28, count: 14, lo: 240, hi: 1900, gain: 0.35 }).thump({ f0: 130, f1: 55, dur: 0.12, gain: 0.5 }).done(0.06);
  },
  // Taking someone in: writhing cloth and wet muscle, tightening. The struggling voice is layered on separately.
  eat_start: (sr, rng) => {
    const s = make(0.95, sr, rng);
    s.squelch({ dur: 0.8, lo: 160, hi: 1100, gain: 0.9, rate: 38, q: 4 }).bubbles({ span: 0.75, count: 26, lo: 200, hi: 1400, gain: 0.3 });
    for (let i = 0; i < 5; i++) s.thump({ at: 0.05 + i * s.r(0.11, 0.15), f0: s.r(120, 180), f1: 55, dur: 0.1, gain: s.r(0.35, 0.7) }).noise({ at: 0.05 + i * 0.13, dur: 0.07, f0: s.r(1800, 3200), f1: 900, q: 0.7, gain: 0.16, attack: 0.02 });
    s.friction({ at: 0.1, dur: 0.7, gain: 0.4, jitter: 0.35, rate: (u) => glide(45, 130, u), amp: (u) => u, body: [[190, 4, 1], [480, 6, 0.7], [1100, 7, 0.2]] });
    return s.done(0.08);
  },
  // The gulp: a throat closes, a low bell of pressure drops, and then nothing.
  eat: (sr, rng) => {
    const s = make(0.75, sr, rng), f = s.r(0.92, 1.1);
    s.layer(0, 0.13, (() => { let ph = 0; return (i, u) => { ph += (glide(330, 120, u) * f) / sr; return Math.sin(TAU * ph + 1.5 * Math.sin(TAU * ph)) * Math.sin(Math.PI * Math.pow(u, 0.6)) * 0.8; }; })());
    s.bubbles({ at: 0.09, span: 0.05, count: 4, lo: 420 * f, hi: 900 * f, gain: 0.6, len: 0.04, rise: 1.4 });
    s.layer(0.14, 0.2, (() => { let ph = 0; return (i, u) => { ph += (glide(150, 72, u) * f) / sr; return Math.sin(TAU * ph) * Math.sin(Math.PI * Math.pow(u, 0.4)); }; })());
    s.thump({ at: 0.15, f0: 95, f1: 34, dur: 0.5, gain: 0.95, attack: 0.012 }).squelch({ at: 0.1, dur: 0.2, lo: 180, hi: 700, gain: 0.5 });
    return s.done(0.15);
  },
  // Losing a light: a note that splits, slides off and stops half way. Rendered at A3, played at the voice's own pitch.
  light_lose: (sr, rng) => {
    const dur = 0.95, snap = 0.2 + rng() * 0.1;
    const x = renderTract({ sr, dur, rng, size: 1, tilt: 2600, oq: 0.6, jitter: 0.012,
      f0: (t) => 220 * (t < snap ? 1 + 0.01 * Math.sin(40 * t) : t < snap + 0.045 ? 1.52 : 0.94 * glide(1, 0.76, smooth((t - snap) / 0.7))), rough: (t) => (t < snap ? 0.05 : 0.7),
      voice: (t) => Math.min(1, t / 0.03) * (t > 0.72 ? 0 : 1 - 0.55 * t) * (t > snap + 0.045 && t < snap + 0.085 ? 0.1 : 1), breath: (t) => 0.3 + (t > snap ? 1.1 : 0) * (1 - t / dur), formants: (t) => mix(V.a, V.U, t / dur) });
    normal(x); return make(dur, sr, rng).add(x).room({ mix: 0.5, time: 0.7 }).done(0.1);
  },
  // Pain, by what caused it.
  hurt_bullet: (sr, rng) => shriek(sr, rng, { dur: 0.42, f: 240, from: V.a, to: V.o, bend: (u) => glide(1.6, 0.6, Math.sqrt(u)) }).thump({ f0: 210, f1: 60, dur: 0.12, gain: 0.8 }).noise({ dur: 0.03, f0: 2400, f1: 900, gain: 0.7 }).squelch({ at: 0.01, dur: 0.22, gain: 0.6 }).done(0.06),
  hurt_fire: (sr, rng) => shriek(sr, rng, { dur: 0.6, f: 420, ratios: [1, 1.33, 1.68, 2.21], rough: 0.55, bend: (u) => 1 + 0.35 * Math.sin(u * 5) - 0.5 * u }).noise({ dur: 0.55, type: 'hp', f0: 3200, gain: 0.4, flutter: 0.9, rate: 120, attack: 0.02 }).done(0.08),
  hurt_blast: (sr, rng) => shriek(sr, rng, { dur: 0.8, f: 150, ratios: [1, 1.5, 2.13, 2.9], rough: 0.6, from: V.a, to: V.u, bend: (u) => glide(1.5, 0.45, u) }).thump({ f0: 110, f1: 32, dur: 0.4, gain: 1 }).squelch({ dur: 0.4, gain: 0.6 }).done(0.1),
  surge: (sr, rng) => {
    const s = shriek(sr, rng, { dur: 0.6, f: 72, ratios: [1, 1.26, 1.5, 2.02], rough: 0.5, from: V.u, to: V.a, size: 0.7, breath: 1.2, bend: (u) => 0.8 + 0.7 * Math.sin(Math.PI * Math.min(1, u * 1.3)) });
    s.out.forEach((v, i) => { s.out[i] = v * 0.55; });
    s.noise({ dur: 0.45, f0: 140, fm: 1500, f1: 240, q: 0.9, gain: 1, attack: 0.09, shape: 1.6, pink: true }).thump({ f0: 130, f1: 36, dur: 0.42, gain: 1, attack: 0.006 });
    return s.bubbles({ span: 0.3, count: 12, lo: 250, hi: 1300, gain: 0.25 }).done(0.12);
  },
  // Dimming is a breath held; coming back is the breath let go.
  dim_on: (sr, rng) => {
    const d = 0.75, s = make(d, sr, rng);
    for (const [r, g] of [[1, 1], [1.5, 0.6], [2.02, 0.4], [3.01, 0.2]]) { let ph = rng(); s.layer(0, d, (i, u) => { ph += (330 * r * glide(1, 0.5, smooth(u))) / sr; return Math.sin(TAU * ph) * g * 0.35 * Math.sin(Math.PI * Math.pow(u, 0.45)); }); }
    return s.noise({ dur: d * 0.9, f0: 2600, f1: 220, q: 1.2, gain: 0.5, attack: 0.2, shape: 1.2, pink: true }).filter('lp', 5000, 240).done(0.15);
  },
  dim_off: (sr, rng) => {
    const d = 0.65, s = make(d, sr, rng);
    for (const [r, g] of [[1, 1], [1.5, 0.6], [2.01, 0.5], [3.02, 0.3]]) { let ph = rng(); s.layer(0, d, (i, u) => { ph += (165 * r * glide(1, 2, smooth(u * 1.4))) / sr; return Math.sin(TAU * ph) * g * 0.35 * Math.sin(Math.PI * Math.pow(u, 0.7)); }); }
    return s.noise({ dur: d, f0: 260, f1: 1900, q: 1, gain: 0.4, attack: 0.35, shape: 1, pink: true }).done(0.2);
  },
  // The sonar moan: something enormous being gentle. It is the colony's four notes, run together in one breath.
  hum: (sr, rng) => {
    const dur = 2.2, s = make(dur, sr, rng), hold = 0.9 + rng() * 0.2, voice = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t / dur, 0.62)), 1.2);
    const f0 = keys([[0, 104], [0.16, 110], [0.36 * hold, 110], [0.55 * hold, 146.8], [0.85 * hold, 146.8], [1.02 * hold, 174.6], [1.3 * hold, 174.6], [1.5 * hold, 164.8], [dur, 161]]);
    for (const [r, g, sz] of [[1, 1, 0.62], [1.5, 0.35, 0.75], [0.5, 0.75, 0.55], [2.005, 0.2, 0.8]]) s.add(normal(renderTract({ sr, dur, rng, size: sz, tilt: 900, oq: 0.8, breath: 0.15, jitter: 0.002, voice, f0: (t) => f0(t) * r * (1 + 0.006 * Math.sin(TAU * 4.6 * t + r)), formants: keys([[0, V.u], [dur * 0.5, V.O], [dur, V.u]]) })), 0, g * 0.4);
    return s.room({ mix: 0.35, time: 1.2, size: 1.6 }).done(0.3);
  },
  shed: (sr, rng) => make(0.6, sr, rng).squelch({ dur: 0.3, lo: 180, hi: 900, gain: 0.6 }).thump({ at: 0.12, f0: 260, f1: 75, dur: 0.16, gain: 0.8, attack: 0.01 }).bubbles({ at: 0.14, span: 0.25, count: 7, lo: 260, hi: 900, gain: 0.45, len: 0.05, rise: 1.2 }).done(0.1),
  // A lost light coming home: a small sung "ah" with glass in it. At A4.
  wisp: (sr, rng) => {
    const dur = 0.9, x = normal(renderTract({ sr, dur, rng, size: 1.15, tilt: 1700, oq: 0.75, breath: 0.35, jitter: 0.003, f0: (t) => 440 * glide(0.89, 1, smooth(t / 0.12)) * (1 + 0.006 * Math.sin(TAU * 5.4 * t)), voice: (t) => Math.min(1, t / 0.05) * Math.pow(1 - t / dur, 1.7), formants: (t) => mix(V.u, V.V, t / 0.4 > 1 ? 1 : t / 0.4) }));
    return make(dur, sr, rng).add(x, 0, 0.8).ring({ f: 880, material: 'glass', gain: 0.12, hard: 0.2, size: 2, spread: 0.002, modes: [1, 1.5, 2.01] }).done(0.15);
  },
  egg: (sr, rng) => make(0.5, sr, rng).bubbles({ span: 0.12, count: 4, lo: 300, hi: 800, gain: 0.6, len: 0.05, rise: 1.3 }).squelch({ dur: 0.2, gain: 0.4 }).thump({ at: 0.05, f0: 90, f1: 170, dur: 0.2, gain: 0.5, attack: 0.03 }).done(0.08),
  // A keepsake: breath, then two notes as if from a small thing somebody owned. Rendered around D5.
  memory: (sr, rng) => {
    const s = make(2.6, sr, rng), a = 587.3;
    s.noise({ dur: 0.7, f0: 900, f1: 500, q: 1.2, gain: 0.12, attack: 0.3, pink: true });
    [[0.1, 1], [0.72, semis(3)], [1.3, semis(2)]].forEach(([t, r]) => { s.ring({ at: t, f: a * r, material: 'glass', gain: 0.5, hard: 0.35, size: 3.6, spread: 0.0015, modes: [1, 2.756, 5.4] }).noise({ at: t, dur: 0.012, f0: 3000, gain: 0.15 }); });
    return s.room({ mix: 0.6, time: 1.6, size: 1.3 }).done(0.3);
  },
  thread_start: (sr, rng) => {
    const d = 0.62, s = make(d, sr, rng), f = s.r(0.95, 1.06);
    for (const [r, g] of [[1, 1], [1.007, 0.8], [2.4, 0.3], [3.9, 0.14]]) { let ph = rng(); s.layer(0, d, (i, u) => { ph += (glide(520, 1250, smooth(u)) * r * f * (1 + 0.012 * Math.sin(TAU * 17 * i / sr) * u)) / sr; return Math.sin(TAU * ph) * g * 0.3 * Math.sin(Math.PI * Math.pow(u, 1.4)); }); }
    return s.noise({ dur: d, f0: 1500, f1: 5200, q: 3, gain: 0.3, attack: d * 0.7, shape: 0.6 }).squelch({ dur: 0.15, lo: 500, hi: 2200, gain: 0.25 }).done(0.04);
  },
  thread_fail: (sr, rng) => make(0.3, sr, rng).friction({ dur: 0.2, gain: 0.6, rate: (u) => glide(420, 90, u), amp: (u) => 1 - u, body: [[620, 5, 1], [1500, 6, 0.4]] }).noise({ dur: 0.02, type: 'hp', f0: 1500, gain: 0.4 }).squelch({ at: 0.05, dur: 0.15, gain: 0.35 }).done(0.05),
  // Going under: the whole sea closes over your head.
  thread_in: (sr, rng) => {
    const s = make(1.7, sr, rng);
    s.noise({ dur: 1.5, f0: 3800, f1: 110, q: 0.9, gain: 1, attack: 0.02, shape: 1.6, pink: true }).thump({ f0: 140, f1: 30, dur: 0.9, gain: 1, attack: 0.01, fast: 3 }).thump({ at: 0.22, f0: 70, f1: 38, dur: 0.3, gain: 0.6, attack: 0.02 });
    return s.bubbles({ at: 0.1, span: 1.1, count: 22, lo: 170, hi: 900, gain: 0.3, len: 0.06, rise: 1 }).filter('lp', 7000, 300).done(0.4);
  },
  thread_out: (sr, rng) => {
    const s = make(0.9, sr, rng);
    s.noise({ dur: 0.7, f0: 160, f1: 3600, q: 0.9, gain: 0.9, attack: 0.5, shape: 0.9, pink: true }).noise({ at: 0.52, dur: 0.3, type: 'hp', f0: 900, gain: 0.35, attack: 0.02 });
    return s.bubbles({ at: 0.2, span: 0.5, count: 18, lo: 350, hi: 2400, gain: 0.35, rise: 1 }).thump({ at: 0.5, f0: 60, f1: 110, dur: 0.2, gain: 0.5, attack: 0.05 }).done(0.12);
  },
  // A nest opening: low bells under water, one after another, and a long wet unfolding.
  nest_wake: (sr, rng) => {
    const s = make(4.2, sr, rng), d = 73.4;
    [[0, 1], [0.35, 2], [0.75, 3], [1.2, 4], [1.7, 6]].forEach(([t, r], i) => { for (const w of [1, 1.004]) { let ph = rng(); s.layer(t, 4.2 - t, (k, u) => { ph += (d * r * w) / sr; return Math.sin(TAU * ph + 0.5 * Math.sin(TAU * ph * 2) * (1 - u)) * smooth(u * 9) * Math.pow(1 - u, 1.8) * 0.3 / (1 + i * 0.5); }); } });
    s.squelch({ dur: 1.6, lo: 130, hi: 800, gain: 0.35, rate: 14, q: 5 }).bubbles({ at: 0.2, span: 2.6, count: 30, lo: 180, hi: 1100, gain: 0.14, len: 0.07, rise: 1.2 }).noise({ dur: 3, f0: 200, fm: 900, f1: 180, q: 1, gain: 0.25, attack: 1, pink: true });
    return s.room({ mix: 0.5, time: 2, size: 1.7 }).done(0.8);
  },
  checkpoint: (sr, rng) => {
    const s = make(2, sr, rng);
    [[0, 146.8], [0.16, 220], [0.34, 293.7]].forEach(([t, f]) => s.ring({ at: t, f, material: 'pipe', gain: 0.4, hard: 0.05, size: 1.2, spread: 0.001, modes: [1, 2, 3.01] }));
    return s.room({ mix: 0.6, time: 1.4 }).filter('lp', 2400, 900).done(0.4);
  },
  // Dying: a dozen notes let go of each other.
  death: (sr, rng) => {
    const dur = 3, s = make(dur, sr, rng), notes = [98, 146.8, 174.6, 220, 261.6, 293.7, 349.2];
    notes.forEach((f, i) => {
      const go = 0.1 + i * 0.12 + rng() * 0.3, way = (rng() < 0.65 ? -1 : 1) * (0.25 + rng() * 0.5), stopAt = 1.2 + rng() * 1.6;
      s.add(normal(renderTract({ sr, dur, rng, size: 0.9 + rng() * 0.25, tilt: 2200, oq: 0.6, narrow: 1.2, jitter: 0.008, f0: (t) => f * Math.pow(2, t < go ? 0 : way * Math.pow((t - go) / 1.4, 1.6)) * (1 + 0.012 * Math.sin(TAU * (5 + i * 0.3) * t)), rough: (t) => (t < go ? 0.05 : Math.min(0.7, (t - go) * 0.5)), voice: (t) => Math.min(1, t / 0.02) * (t > stopAt ? 0 : 1 - 0.6 * t / stopAt), breath: (t) => Math.min(1.2, t) * Math.max(0, 1 - t / dur), formants: (t) => mix(V.a, V.u, Math.min(1, t / 2)) })), 0, 0.3);
    });
    s.thump({ f0: 90, f1: 26, dur: 1.4, gain: 1, fast: 3 }).squelch({ at: 0.05, dur: 1, gain: 0.5, lo: 150, hi: 900, rate: 25 });
    return s.room({ mix: 0.4, time: 1.6 }).done(0.6);
  },
  respawn: (sr, rng) => make(1.8, sr, rng).noise({ dur: 1.4, f0: 120, f1: 1400, q: 1, gain: 0.7, attack: 1.1, shape: 0.7, pink: true }).bubbles({ at: 0.5, span: 0.9, count: 20, lo: 200, hi: 1200, gain: 0.3, rise: 1 }).thump({ at: 1.18, f0: 80, f1: 48, dur: 0.5, gain: 0.9, attack: 0.02 }).ring({ at: 1.2, f: 146.8, material: 'pipe', gain: 0.35, hard: 0.05, modes: [1, 2, 3], spread: 0.001 }).done(0.3),
  give: (sr, rng) => {
    const s = make(3.4, sr, rng);
    [73.4, 110, 146.8, 164.8, 220].forEach((f, i) => s.add(normal(renderTract({ sr, dur: 3, rng, size: 0.85 + i * 0.05, tilt: 1800, oq: 0.7, breath: 0.3, jitter: 0.002, f0: (t) => f * (1 - 0.06 * Math.exp(-t * 5)) * (1 + 0.007 * Math.sin(TAU * (4.7 + i * 0.2) * t)), voice: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t / 3, 0.7)), 1.4), formants: keys([[0, V.u], [1.1, V.a], [3, V.o]]) })), i * 0.07, 0.3));
    return s.thump({ f0: 60, f1: 34, dur: 1, gain: 0.8, attack: 0.05 }).room({ mix: 0.5, time: 1.8, size: 1.5 }).done(0.5);
  },
  // Loops (seconds given in the registry). Movement: a continuous wet drag, level driven by speed.
  slither: (sr, rng) => {
    const s = make(4.4, sr, rng);
    s.layer(0, 4.4, (() => { const f = new Svf(sr), g = new Svf(sr); let hz = 300, goal = 300, a = 0.5, ag = 0.5; return (i) => { if (i % 32 === 0) { if (rng() < 0.03) { goal = glide(170, 760, rng()); ag = 0.2 + rng() * 0.8; } hz += (goal - hz) * 0.05; a += (ag - a) * 0.05; f.set(hz, 2.6); g.set(hz * 2.7, 3); } const x = rng() * 2 - 1; f.step(x); g.step(x); return (f.bp + g.bp * 0.25) * a; }; })());
    return s.bubbles({ span: 4.3, count: 50, lo: 260, hi: 1300, gain: 0.35 }).out;
  },
  swim: (sr, rng) => make(4.4, sr, rng).layer(0, 4.4, (() => { const f = new Svf(sr); let hz = 300, goal = 300; return (i) => { if (i % 32 === 0) { if (rng() < 0.02) goal = glide(130, 520, rng()); hz += (goal - hz) * 0.03; f.set(hz, 1.2); } return f.step(rng() * 2 - 1); }; })()).bubbles({ span: 4.2, count: 45, lo: 180, hi: 900, gain: 0.4, len: 0.06, rise: 1.2 }).out,
  burn: (sr, rng) => {
    const s = make(2.4, sr, rng);
    return s.noise({ dur: 2.4, type: 'hp', f0: 2600, gain: 0.5, shape: 0, attack: 0.001, flutter: 0.95, rate: 90 }).noise({ dur: 2.4, f0: 900, q: 1.5, gain: 0.4, shape: 0, attack: 0.001, flutter: 0.8, rate: 40 }).out;
  },
};
