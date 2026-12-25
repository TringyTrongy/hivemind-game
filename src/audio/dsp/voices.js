// Sounds people make when there are no words left. `who` = { f0, size, breath, edge } describes a throat.
import { Sound, finish, lerp, glide } from './core.js';
import { renderTract, keys, VOWELS as V } from './tract.js';

const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const open = (v, k) => [v[0] * (1 + 0.45 * k), v[1] * (1 + 0.06 * k), v[2]]; // a wide-open jaw lifts the first formant

// A short, sharp pull of air through the open mouth.
function inhale(who, sr, rng, dur, gain) {
  const from = pick(rng, [V['@'], V.V, V.A]), to = pick(rng, [V.A, V.a, V.I]);
  return renderTract({ sr, dur, rng, f0: 150, voice: 0, size: who.size, narrow: 1.6, formants: (t) => mix(from, to, t / dur), breath: (t) => gain * Math.pow(Math.sin(Math.PI * Math.min(1, t / dur)), 0.7) * (0.4 + 0.6 * t / dur) });
}
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// Three kinds: 'run' (long, breaks at the top), 'held' (shorter, squeezed, strangled at the end), 'short' (a yelp).
export function scream(who, sr, rng, kind = 'run') {
  const dur = { run: 1.15, held: 0.95, short: 0.42 }[kind] * (0.85 + rng() * 0.35), breathIn = kind === 'run' ? 0.16 : 0.05;
  const top = lerp(430, 760, Math.pow(rng(), 1.2)) * Math.pow(who.f0 / 110, 0.55) * (kind === 'short' ? 0.85 : 1), vowel = pick(rng, [V.a, V.A, V.V, V.e]), end = pick(rng, [V.a, V.O, V['@']]);
  const breakAt = 0.45 + rng() * 0.35, drop = kind === 'held' ? 0.55 : lerp(0.62, 0.8, rng()), shake = 5.5 + rng() * 3;
  const f0 = (t) => {
    const u = t / dur, rise = Math.min(1, u / (kind === 'short' ? 0.12 : 0.17)), sag = glide(1, drop, Math.pow(Math.max(0, (u - 0.35) / 0.65), 1.5));
    const crack = u > breakAt && u < breakAt + 0.05 ? 1.35 : 1;
    return glide(who.f0 * 1.5, top, Math.sqrt(rise)) * sag * crack * (1 + 0.03 * Math.sin(6.28 * shake * t) * u + 0.012 * Math.sin(6.28 * 13.7 * t));
  };
  const voice = (t) => { const u = t / dur; return Math.min(1, u / 0.05) * Math.pow(Math.max(0, 1 - u), kind === 'held' ? 0.35 : 0.7) * (kind === 'held' ? 0.75 + 0.25 * Math.sin(6.28 * 9 * t) : 1); };
  const rough = (t) => { const u = t / dur; return 0.16 + who.edge * 0.3 + (u > breakAt - 0.1 ? 0.45 : 0) * Math.min(1, (u - breakAt + 0.1) * 8) + (u < 0.1 ? 0.2 : 0); };
  const choke = kind === 'held' ? (u) => Math.max(0, (u - 0.7) / 0.3) : () => 0;
  const body = renderTract({ sr, dur, rng, f0, voice, rough, breath: (t) => 0.9 + 1.6 * (t / dur), tilt: 9500, oq: 0.44, bright: 2.6, size: who.size, narrow: 1.35, jitter: 0.012,
    formants: (t) => { const u = t / dur; return mix(open(mix(vowel, end, u), 1 - u * 0.5), V.u, choke(u) * 0.7); } });
  const s = new Sound(breathIn + dur + 0.05, sr, rng() * 1e9);
  if (kind === 'run') s.add(finish(inhale(who, sr, rng, breathIn, 0.9), sr, 0.03), 0, 0.5);
  s.add(body, breathIn * 0.9, 1);
  normal(s.out); return s.drive(1.6).done(0.05);
}

export function gasp(who, sr, rng) {
  const a = 0.26 + rng() * 0.14, s = new Sound(a + 0.35, sr, rng() * 1e9);
  s.add(finish(inhale(who, sr, rng, a, 1.6), sr, 0.04), 0, 1);
  const d = 0.2, f = who.f0 * lerp(1.3, 1.7, rng()); // the little sound the throat makes as it shuts
  s.add(renderTract({ sr, dur: d, rng, f0: (t) => f * (1 - 0.6 * t), voice: (t) => 0.1 * Math.sin(Math.PI * t / d), breath: (t) => 0.9 * (1 - t / d), size: who.size, tilt: 1600, oq: 0.75, rough: 0.3, formants: () => V['@'] }), a * 0.88, 0.8);
  normal(s.out); return s.done(0.05);
}

// The last air going out: used when a person dies or is knocked down.
export function groan(who, sr, rng, hard = false) {
  const d = hard ? 0.34 : 0.8 + rng() * 0.3, f = who.f0 * (hard ? 1.45 : 1.15), a = pick(rng, [V.V, V.a, V.O]), b = pick(rng, [V.U, V['@'], V.o]);
  const out = renderTract({ sr, dur: d, rng, size: who.size, tilt: hard ? 3500 : 1500, oq: 0.6, narrow: 1.2, jitter: 0.02,
    bright: hard ? 1.2 : 0.4, f0: (t) => f * glide(hard ? 1.25 : 1, hard ? 0.6 : 0.55, Math.sqrt(t / d)), voice: (t) => Math.min(1, t / 0.015) * Math.pow(1 - t / d, hard ? 1.2 : 1.6), breath: (t) => 0.4 + 0.8 * t / d * (1 - t / d) * 2,
    rough: (t) => 0.25 + 0.55 * t / d, formants: (t) => mix(a, b, t / d) });
  normal(out); return finish(out, sr, 0.06);
}

// Fighting for air inside something soft. Played under the wet layer while a person is being taken.
export function smothered(who, sr, rng) {
  const d = 0.62, out = renderTract({ sr, dur: d, rng, size: who.size, tilt: 1100, oq: 0.55, narrow: 1.4, jitter: 0.03,
    f0: (t) => who.f0 * 2.1 * (1 + 0.18 * Math.sin(6.28 * 7.3 * t)) * (1 - 0.25 * t / d), voice: (t) => Math.pow(Math.max(0, Math.sin(6.28 * 3.2 * t + 0.6)), 0.7) * (1 - 0.6 * t / d), breath: 0.25, rough: 0.35,
    formants: (t) => mix(V.m, V.U, 0.5 + 0.5 * Math.sin(6.28 * 4.1 * t)) });
  normal(out); return finish(out, sr, 0.05);
}

// One slow breath, in or out, heard from inside a head.
export function breathing(who, sr, rng, out) {
  const d = out ? 1.35 : 1.1, a = out ? V.V : V.I, b = out ? V.U : V['@'];
  const x = renderTract({ sr, dur: d, rng, f0: 100, voice: 0, size: who.size, narrow: 1.8, breath: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t / d, out ? 0.6 : 1.2)), 1.3), formants: (t) => mix(a, b, t / d) });
  const s = new Sound(d, sr, 1); s.out.set(x); s.filter('lp', out ? 1500 : 2300); normal(s.out); return s.done(0.05);
}

export function normal(x, to = 0.8) { let p = 1e-9; for (const v of x) p = Math.max(p, Math.abs(v)); const k = to / p; for (let i = 0; i < x.length; i++) x[i] *= k; return x; }

// Somebody humming the four notes to themselves, taking breath in the wrong place. A D F E, in their own register.
export function humTune(who, sr, rng) {
  const base = who.f0 > 160 ? 220 : 110, notes = [[0, 0.75], [5, 0.95], [8, 1.05], [7, 1.7]], s = new Sound(5.6, sr, rng() * 1e9), flat = 1 - rng() * 0.012; let t = 0.05, last = base;
  notes.forEach(([n, d], i) => {
    const f = base * Math.pow(2, n / 12) * flat, from = last;
    s.add(renderTract({ sr, dur: d, rng, size: who.size, tilt: 1000, oq: 0.75, jitter: 0.008, breath: 0.3, f0: (u) => lerp(from, f, Math.min(1, u / 0.09)) * (1 + 0.006 * Math.sin(6.28 * 5 * u) * Math.min(1, u)), voice: (u) => Math.min(1, u / 0.07) * Math.min(1, (d - u) / (i === 3 ? 0.7 : 0.08)), formants: () => mix(V.m, V['@'], 0.12) }), t, 1);
    t += d; last = f;
    if (i === 1) { s.add(finish(inhale(who, sr, rng, 0.35, 0.5), sr, 0.04), t + 0.03, 0.25); t += 0.42; }
  });
  normal(s.out); return s.done(0.1);
}
