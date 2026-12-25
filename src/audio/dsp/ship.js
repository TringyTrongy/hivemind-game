// The ship and what happens to it: steel, wood, glass, machines, weapons, weather.
import { Sound, TAU, glide, lerp, smooth, Svf } from './core.js';

const make = (len, sr, rng) => new Sound(len, sr, rng() * 4e9);

const HULL = [[58, 14, 1], [97, 16, 0.8], [151, 18, 0.55], [233, 20, 0.35], [377, 22, 0.2], [610, 24, 0.1]];
const HINGE = [[420, 14, 1], [980, 18, 0.7], [1730, 20, 0.45], [2900, 22, 0.25]];
const PLANK = [[210, 7, 1], [430, 9, 0.7], [910, 10, 0.35]];

function shards(s, at, count, span, lo, hi, gain) {
  return s.scatter(count, at, span, (t) => s.ring({ at: t, f: s.r(lo, hi), material: 'glass', gain: gain * s.r(0.2, 1), hard: 0.9, size: s.r(0.15, 0.6), spread: 0.08 }));
}
function splinters(s, at, count, span, gain) {
  return s.scatter(count, at, span, (t) => s.noise({ at: t, dur: s.r(0.006, 0.02), f0: s.r(1200, 3500), q: 1.4, gain: gain * s.r(0.3, 1), attack: 0.0005 }).ring({ at: t, f: s.r(350, 1100), material: 'wood', gain: gain * 0.6, hard: 1, size: 0.6, spread: 0.1 }));
}
function rubble(s, at, count, span, gain) {
  return s.scatter(count, at, span, (t) => s.ring({ at: t, f: s.r(600, 2600), material: s.rng() < 0.6 ? 'tin' : 'plate', gain: gain * s.r(0.15, 1), hard: 0.8, size: 0.25, spread: 0.1 }));
}
function motor(s, at, dur, f, gain) {
  let ph = 0; const sr = s.sr;
  return s.layer(at, dur, (i, u) => { ph += (f * smooth(u * 5) * (1 - 0.35 * smooth((u - 0.85) * 6))) / sr; const w = Math.sin(TAU * ph) + 0.5 * Math.sin(TAU * ph * 2.01) + 0.35 * Math.sin(TAU * ph * 5.03) + 0.2 * Math.sin(TAU * ph * 11); return w * gain * smooth(u * 8) * smooth((1 - u) * 8); });
}

// Something heavy meeting a bulkhead. k 0..1 is how heavy.
function slam(sr, rng, k) {
  const s = make(lerp(0.7, 1.9, k), sr, rng), f = s.vary(lerp(210, 92, k), 0.12);
  s.thump({ f0: lerp(165, 120, k), f1: lerp(62, 36, k), dur: lerp(0.18, 0.6, k), gain: 0.85, drive: 1.4, fast: 4 });
  s.noise({ dur: lerp(0.03, 0.07, k), f0: 2600, f1: 700, q: 0.6, gain: 1.5, attack: 0.0006 }).noise({ dur: lerp(0.14, 0.45, k), f0: 520, f1: 210, q: 0.6, gain: 1.2, attack: 0.001 });
  s.ring({ f, material: 'plate', gain: lerp(0.34, 0.5, k), size: lerp(0.35, 0.9, k), hard: 0.75 });
  if (k > 0.3) rubble(s, 0.07, Math.round(4 + k * 14), 0.25 + k * 0.7, 0.09);
  return s.drive(1 + k).done(0.12);
}

function gun(sr, rng, big) {
  const s = make(big ? 0.95 : 0.7, sr, rng);
  s.noise({ dur: 0.006, type: 'hp', f0: 1500, gain: 1.6, attack: 0.0002 }).noise({ dur: big ? 0.13 : 0.09, f0: big ? 1300 : 1900, f1: 400, q: 0.5, gain: 1.5, attack: 0.0006, shape: 3 });
  s.thump({ f0: big ? 190 : 260, f1: big ? 48 : 80, dur: big ? 0.2 : 0.12, gain: 1.3, drive: 2, attack: 0.0006 });
  s.noise({ at: 0.012, dur: big ? 0.8 : 0.55, type: 'lp', f0: 2600, f1: 260, gain: 0.4, shape: 3.5, pink: true }).ring({ at: 0.03, f: s.r(1500, 2100), material: 'tin', gain: 0.1, size: 0.5 });
  return s.drive(2.2).room({ mix: 0.5, time: 0.55, size: 1.2 }).done(0.15);
}

function step(sr, rng, kind) {
  const s = make(0.32, sr, rng), k = s.r(0.8, 1);
  s.thump({ f0: s.r(120, 150), f1: 62, dur: 0.07, gain: 0.8 * k, attack: 0.003 });
  if (kind === 'steel') s.ring({ f: s.r(330, 420), material: 'plate', gain: 0.22, hard: 0.35, size: 0.16 }).noise({ dur: 0.03, f0: 1500, q: 0.7, gain: 0.35, attack: 0.002 }).noise({ at: s.r(0.05, 0.08), dur: 0.035, f0: 1100, q: 0.8, gain: 0.2 });
  else if (kind === 'wood') s.ring({ f: s.r(140, 190), material: 'wood', gain: 0.8, hard: 0.3, size: 1.1 }).noise({ dur: 0.03, f0: 700, gain: 0.3 }).noise({ at: 0.06, dur: 0.04, f0: 900, gain: 0.16 });
  else s.noise({ dur: 0.09, f0: 2100, f1: 900, q: 0.7, gain: 0.45, attack: 0.004 }).bubbles({ at: 0.015, span: 0.08, count: 5, lo: 700, hi: 2600, gain: 0.3 }).noise({ at: 0.07, dur: 0.12, type: 'hp', f0: 2500, gain: 0.12, attack: 0.02 });
  if (rng() < 0.3) s.noise({ at: 0.02, dur: 0.12, f0: 2600, f1: 1800, q: 1, gain: 0.07, attack: 0.05 }); // clothes
  return s.done(0.05);
}

function splash(sr, rng, k) {
  const s = make(lerp(0.6, 1.6, k), sr, rng);
  s.noise({ dur: lerp(0.3, 1, k), f0: 700, fm: 1900, f1: 900, q: 0.5, gain: 0.9, attack: 0.02, shape: 2.2 }).thump({ f0: lerp(220, 120, k), f1: 45, dur: lerp(0.15, 0.45, k), gain: 0.9, attack: 0.006 });
  return s.noise({ at: 0.03, dur: lerp(0.4, 1.3, k), type: 'hp', f0: 2600, gain: 0.22, attack: 0.05, shape: 1.8, flutter: 0.7, rate: 60 }).bubbles({ at: 0.03, span: lerp(0.4, 1.2, k), count: Math.round(lerp(12, 45, k)), lo: 220, hi: 2400, gain: 0.4, rise: 0.9 }).done(0.2);
}

export const SHIP_SOUNDS = {
  slam_small: (sr, rng) => slam(sr, rng, 0.12), slam_mid: (sr, rng) => slam(sr, rng, 0.5), slam_big: (sr, rng) => slam(sr, rng, 1),
  slam_body: (sr, rng) => { const s = make(0.55, sr, rng); return s.thump({ f0: 175, f1: 62, dur: 0.18, gain: 0.8, drive: 1.5 }).noise({ dur: 0.08, f0: 900, f1: 350, q: 0.6, gain: 2, attack: 0.001 }).ring({ f: s.r(170, 230), material: 'flesh', gain: 0.8, hard: 0.4 }).noise({ at: 0.01, dur: 0.16, f0: 2400, f1: 1300, gain: 0.3, attack: 0.02 }).ring({ f: 130, material: 'plate', gain: 0.14, size: 0.5, hard: 0.3 }).done(0.08); },
  fall_body: (sr, rng) => { const s = make(0.75, sr, rng), b = s.r(0.09, 0.16); s.thump({ f0: 130, f1: 50, dur: 0.18, gain: 0.9 }).noise({ dur: 0.08, f0: 600, f1: 250, gain: 0.6 }).thump({ at: b, f0: 170, f1: 70, dur: 0.12, gain: 0.7 }).noise({ at: b, dur: 0.05, f0: 1100, gain: 0.35 }); return s.noise({ at: b + 0.05, dur: 0.3, f0: 2200, f1: 1200, gain: 0.1, attack: 0.05 }).ring({ at: b + s.r(0.05, 0.12), f: s.r(700, 1300), material: 'tin', gain: 0.12, size: 0.6 }).done(0.08); },
  footstep_steel: (sr, rng) => step(sr, rng, 'steel'), footstep_wood: (sr, rng) => step(sr, rng, 'wood'), footstep_wet: (sr, rng) => step(sr, rng, 'wet'),
  climb: (sr, rng) => { const s = make(0.35, sr, rng); return s.ring({ f: s.r(420, 560), material: 'pipe', gain: 0.4, hard: 0.35, size: 0.12 }).thump({ f0: 130, f1: 80, dur: 0.05, gain: 0.4 }).noise({ at: 0.02, dur: 0.08, f0: 2300, gain: 0.08, attack: 0.03 }).done(0.05); },

  // Things breaking.
  lamp_break: (sr, rng) => { const s = make(1.1, sr, rng); s.noise({ dur: 0.012, type: 'hp', f0: 900, gain: 1.3, attack: 0.0003 }).thump({ f0: 420, f1: 90, dur: 0.07, gain: 0.9, attack: 0.0008 }); shards(s, 0.01, 22, 0.65, 1900, 6800, 0.2); return s.scatter(7, 0.03, 0.4, (t) => s.noise({ at: t, dur: 0.012, f0: s.r(2500, 6000), q: 0.6, gain: 0.35, attack: 0.0005 })).done(0.1); },
  lamp_flicker: (sr, rng) => { const s = make(0.35, sr, rng); let ph = 0; return s.scatter(5, 0, 0.25, (t) => s.noise({ at: t, dur: 0.008, f0: s.r(1800, 4500), gain: 0.8, attack: 0.0004 })).layer(0, 0.3, (i, u) => { ph += 100 / sr; return (Math.abs(Math.sin(TAU * ph)) > 0.93 ? 0.5 : 0) * (1 - u); }).filter('hp', 180).done(0.04); },
  glass_smash: (sr, rng) => { const s = make(1.7, sr, rng); s.noise({ dur: 0.06, type: 'hp', f0: 1200, gain: 1.3, attack: 0.0005, shape: 2 }).thump({ f0: 240, f1: 70, dur: 0.1, gain: 0.8 }); shards(s, 0, 26, 0.25, 900, 3500, 0.3); return shards(s, 0.15, 40, 1.2, 2200, 7500, 0.16).done(0.15); },
  wood_smash: (sr, rng) => { const s = make(1.1, sr, rng); s.thump({ f0: 170, f1: 55, dur: 0.2, gain: 1, drive: 1 }).noise({ dur: 0.05, f0: 1300, f1: 600, q: 0.6, gain: 1.2, attack: 0.0006 }).friction({ dur: 0.18, gain: 0.7, jitter: 0.5, rate: (u) => glide(260, 60, u), body: PLANK }); splinters(s, 0.01, 16, 0.22, 0.5); return splinters(s, 0.25, 12, 0.7, 0.2).drive(1.3).done(0.1); },
  metal_tear: (sr, rng) => { const s = make(1.8, sr, rng), f = s.r(0.9, 1.15); s.friction({ dur: 0.75, gain: 0.8, jitter: 0.12, rate: (u) => glide(75, 330, u * u) * f * (1 + 0.12 * Math.sin(u * 31)), amp: (u) => 0.4 + 0.6 * u, body: [[240 * f, 9, 1], [560 * f, 12, 0.9], [1270 * f, 14, 0.7], [2600 * f, 14, 0.4]] }); return s.thump({ at: 0.7, f0: 130, f1: 40, dur: 0.4, gain: 1, drive: 1 }).noise({ at: 0.7, dur: 0.05, f0: 2000, gain: 1, attack: 0.0006 }).ring({ at: 0.7, f: 130 * f, material: 'plate', gain: 0.4, size: 0.7 }).done(0.15); },
  grate_break: (sr, rng) => { const s = make(1.3, sr, rng), f = s.r(300, 380); for (let i = 0; i < 5; i++) s.ring({ at: i * i * s.r(0.02, 0.035), f: s.vary(f, 0.04), material: 'tin', gain: 0.7 / (1 + i * 0.6), size: 2.2, hard: 0.7 }); return s.noise({ dur: 0.04, f0: 2200, gain: 0.8, attack: 0.0005 }).thump({ f0: 160, f1: 60, dur: 0.13, gain: 0.7 }).drive(1.3).done(0.12); },
  strain: (sr, rng) => { const s = make(1.1, sr, rng); return s.friction({ dur: 0.95, gain: 0.9, jitter: 0.3, rate: (u) => glide(24, 58, u), amp: (u) => Math.pow(Math.sin(Math.PI * u), 0.6), body: HULL }).friction({ at: 0.1, dur: 0.7, gain: 0.25, jitter: 0.4, rate: (u) => glide(110, 190, u), body: HINGE }).thump({ at: 0.85, f0: 100, f1: 45, dur: 0.22, gain: 0.7 }).done(0.08); },
  crate_smash: (sr, rng) => { const s = make(0.8, sr, rng); s.thump({ f0: 150, f1: 60, dur: 0.14, gain: 0.8 }).noise({ dur: 0.04, f0: 1100, gain: 1, attack: 0.0006 }); splinters(s, 0, 12, 0.2, 0.5); return splinters(s, 0.2, 7, 0.45, 0.2).done(0.08); },
  bottle_smash: (sr, rng) => { const s = make(0.7, sr, rng); s.ring({ f: s.r(1300, 1900), material: 'glass', gain: 0.5, hard: 1, size: 0.3 }).noise({ dur: 0.02, type: 'hp', f0: 2000, gain: 0.9, attack: 0.0004 }); return shards(s, 0.01, 18, 0.5, 2200, 7500, 0.25).done(0.08); },
  monitor_smash: (sr, rng) => { const s = make(1, sr, rng); s.thump({ f0: 300, f1: 60, dur: 0.18, gain: 1 }).noise({ dur: 0.09, f0: 1600, f1: 400, gain: 1, attack: 0.0006 }); shards(s, 0.02, 16, 0.5, 1500, 6000, 0.2); let ph = 0; return s.layer(0.05, 0.5, (i, u) => { ph += glide(2400, 160, u) / sr; return Math.sin(TAU * ph) * 0.12 * (1 - u); }).done(0.08); },

  prop_wood: (sr, rng) => { const s = make(0.4, sr, rng); return s.ring({ f: s.r(150, 230), material: 'wood', gain: 1, size: 1.5, hard: 0.5 }).thump({ f0: 140, f1: 65, dur: 0.09, gain: 0.8 }).noise({ dur: 0.02, f0: 1200, gain: 0.5, attack: 0.0008 }).done(0.05); },
  prop_metal: (sr, rng) => { const s = make(1, sr, rng); return s.ring({ f: s.r(170, 260), material: 'plate', gain: 0.6, size: 0.5, hard: 0.65 }).thump({ f0: 160, f1: 70, dur: 0.1, gain: 0.7 }).noise({ dur: 0.015, f0: 2500, gain: 0.5, attack: 0.0005 }).done(0.08); },
  prop_tin: (sr, rng) => { const s = make(0.6, sr, rng), f = s.r(500, 900); return s.ring({ f, material: 'tin', gain: 0.8, size: 1, hard: 0.8 }).ring({ at: s.r(0.07, 0.12), f: f * 1.02, material: 'tin', gain: 0.35, size: 0.7 }).noise({ dur: 0.01, f0: 3000, gain: 0.4, attack: 0.0004 }).done(0.05); },
  prop_glass: (sr, rng) => { const s = make(0.45, sr, rng); return s.ring({ f: s.r(1400, 2300), material: 'glass', gain: 0.6, size: 0.8, hard: 0.8 }).noise({ dur: 0.008, f0: 3500, gain: 0.3, attack: 0.0004 }).done(0.05); },
  prop_soft: (sr, rng) => { const s = make(0.3, sr, rng); return s.thump({ f0: 130, f1: 60, dur: 0.12, gain: 0.9, attack: 0.004 }).noise({ dur: 0.1, f0: 500, f1: 280, gain: 0.6, attack: 0.005, pink: true }).done(0.05); },

  // Doors.
  door_slide: (sr, rng) => { const s = make(0.75, sr, rng); s.noise({ dur: 0.35, f0: 3200, f1: 1500, q: 0.6, gain: 0.35, attack: 0.02, shape: 1.8 }).friction({ at: 0.03, dur: 0.4, gain: 0.3, jitter: 0.25, rate: () => 48, amp: (u) => Math.sin(Math.PI * u), body: [[340, 5, 1], [900, 6, 0.5]] }); return s.thump({ at: 0.42, f0: 140, f1: 62, dur: 0.12, gain: 0.8 }).ring({ at: 0.42, f: s.r(240, 290), material: 'plate', gain: 0.25, size: 0.22, hard: 0.4 }).done(0.08); },
  door_clear: (sr, rng) => { const s = make(1, sr, rng); for (const [t, f] of [[0, 1180], [0.09, 1575]]) s.layer(t, 0.07, (i, u) => Math.sin(TAU * f * i / sr) * 0.22 * Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.05))); s.thump({ at: 0.17, f0: 220, f1: 90, dur: 0.07, gain: 0.7 }).noise({ at: 0.2, dur: 0.35, f0: 2600, f1: 1200, q: 0.6, gain: 0.3, attack: 0.02 }); return s.thump({ at: 0.62, f0: 130, f1: 58, dur: 0.14, gain: 0.8 }).ring({ at: 0.62, f: 230, material: 'plate', gain: 0.25, size: 0.25, hard: 0.4 }).done(0.08); },
  door_heavy: (sr, rng) => { const s = make(2.2, sr, rng); s.ring({ f: 380, material: 'tin', gain: 0.4, size: 0.6 }).thump({ f0: 150, f1: 70, dur: 0.1, gain: 0.6 }).friction({ at: 0.12, dur: 1.1, gain: 0.8, jitter: 0.35, rate: (u) => glide(38, 85, Math.sin(Math.PI * u)), body: [...HULL.slice(1), [1150, 16, 0.25]] }); return s.thump({ at: 1.25, f0: 95, f1: 34, dur: 0.6, gain: 1.1, drive: 1 }).ring({ at: 1.25, f: 105, material: 'plate', gain: 0.4, size: 0.8, hard: 0.5 }).done(0.2); },
  door_bulk: (sr, rng) => { const s = make(3, sr, rng); motor(s, 0, 2.2, 74, 0.35); s.noise({ dur: 2.2, f0: 420, f1: 900, q: 0.7, gain: 0.5, attack: 0.3, shape: 0.6, pink: true }).friction({ at: 0.2, dur: 1.9, gain: 0.4, jitter: 0.3, rate: () => 21, body: HULL }); return s.thump({ at: 2.15, f0: 85, f1: 29, dur: 0.75, gain: 1.2, drive: 1.2 }).ring({ at: 2.15, f: 84, material: 'plate', gain: 0.45, size: 1, hard: 0.5 }).done(0.2); },
  door_plank: (sr, rng) => { const s = make(0.7, sr, rng); return s.friction({ dur: 0.45, gain: 0.8, jitter: 0.3, rate: (u) => glide(28, 90, u), body: PLANK }).ring({ at: 0.42, f: 170, material: 'wood', gain: 0.9, size: 1.4 }).thump({ at: 0.42, f0: 130, f1: 65, dur: 0.1, gain: 0.7 }).done(0.06); },
  door_grate: (sr, rng) => { const s = make(0.8, sr, rng); return s.friction({ dur: 0.4, gain: 0.35, jitter: 0.4, rate: (u) => glide(60, 120, u), body: HINGE }).ring({ at: 0.36, f: 350, material: 'tin', gain: 0.8, size: 1.8, hard: 0.6 }).ring({ at: 0.43, f: 358, material: 'tin', gain: 0.4, size: 1.6 }).done(0.08); },

  // Hands on machines.
  lever: (sr, rng) => { const s = make(0.6, sr, rng); return s.friction({ dur: 0.16, gain: 0.5, jitter: 0.3, rate: (u) => glide(130, 260, u), body: HINGE }).ring({ at: 0.16, f: s.r(260, 330), material: 'plate', gain: 0.45, size: 0.3, hard: 0.6 }).thump({ at: 0.16, f0: 190, f1: 70, dur: 0.12, gain: 1 }).noise({ at: 0.16, dur: 0.02, f0: 1800, gain: 0.6, attack: 0.0006 }).done(0.06); },
  panel: (sr, rng) => { const s = make(0.4, sr, rng), f = s.r(820, 900); s.noise({ dur: 0.01, f0: 2500, gain: 0.6, attack: 0.0005 }).thump({ f0: 300, f1: 160, dur: 0.03, gain: 0.4 }); return s.layer(0.07, 0.13, (i, u) => Math.tanh(1.6 * Math.sin(TAU * f * i / sr)) * 0.3 * Math.min(1, u * 20) * Math.min(1, (1 - u) * 14)).layer(0.21, 0.13, (i, u) => Math.tanh(1.6 * Math.sin(TAU * f * 1.335 * i / sr)) * 0.3 * Math.min(1, u * 20) * Math.pow(1 - u, 0.7)).filter('lp', 3600).done(0.04); },
  valve: (sr, rng) => { const s = make(1.6, sr, rng), f = s.r(0.9, 1.1); for (const [a, d] of [[0, 0.42], [0.5, 0.36], [0.95, 0.45]]) s.friction({ at: a, dur: d, gain: 0.55, jitter: 0.06, rate: (u) => f * glide(310, 520, Math.sin(Math.PI * u * 0.8)), amp: (u) => Math.pow(Math.sin(Math.PI * u), 0.8), body: [[640 * f, 12, 1], [1290 * f, 16, 0.8], [2580 * f, 18, 0.35]] }); return s.noise({ at: 0.3, dur: 1.2, type: 'hp', f0: 2400, gain: 0.14, attack: 0.5 }).thump({ at: 1.35, f0: 150, f1: 70, dur: 0.1, gain: 0.5 }).done(0.1); },
  breaker: (sr, rng) => { const s = make(1.6, sr, rng); s.thump({ f0: 200, f1: 55, dur: 0.2, gain: 1.1, drive: 1 }).ring({ f: 210, material: 'plate', gain: 0.4, size: 0.35, hard: 0.7 }).noise({ dur: 0.03, f0: 2600, gain: 0.9, attack: 0.0004 }); let ph = 0; return s.layer(0.05, 1.4, (i, u) => { ph += glide(120, 34, smooth(u)) / sr; return (Math.sin(TAU * ph) + 0.5 * Math.sin(TAU * 3 * ph) + 0.25 * Math.sin(TAU * 7 * ph)) * 0.22 * (1 - u); }).done(0.15); },
  radio: (sr, rng) => { const s = make(1.5, sr, rng), f = new Svf(sr); let ph = 0, hz = 900, goal = 900; s.noise({ dur: 0.012, f0: 1800, gain: 0.8, attack: 0.0005 }); return s.layer(0.03, 1.4, (i, u) => { if (i % 64 === 0) { if (rng() < 0.03) goal = glide(300, 2600, rng()); hz += (goal - hz) * 0.03; f.set(1500, 0.9); } ph += hz / sr; f.step((rng() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 900)) + Math.sin(TAU * ph) * 0.5); return f.bp * 0.5 * Math.min(1, u * 30) * Math.min(1, (1 - u) * 6); }).drive(1.5).done(0.05); },
  refuse: (sr, rng) => { const s = make(0.3, sr, rng); return s.thump({ f0: 150, f1: 95, dur: 0.06, gain: 0.8 }).ring({ f: 300, material: 'plate', gain: 0.2, size: 0.08, hard: 0.3 }).ring({ at: 0.09, f: 285, material: 'plate', gain: 0.14, size: 0.08, hard: 0.3 }).done(0.05); },

  // Weapons and fire.
  pistol: (sr, rng) => gun(sr, rng, false), carbine: (sr, rng) => gun(sr, rng, true),
  ricochet: (sr, rng) => { const s = make(0.6, sr, rng), a = s.r(2400, 4200), d = s.r(0.22, 0.42); let ph = 0; s.noise({ dur: 0.012, type: 'hp', f0: 2500, gain: 0.9, attack: 0.0003 }).ring({ f: s.r(700, 1100), material: 'tin', gain: 0.35, size: 0.6, hard: 1 }); return rng() < 0.6 ? s.layer(0.004, d, (i, u) => { ph += (a * glide(1, 0.42, u) * (1 + 0.02 * Math.sin(i / 60))) / sr; return Math.sin(TAU * ph) * 0.22 * Math.pow(1 - u, 1.5); }).done(0.05) : s.done(0.05); },
  swing: (sr, rng) => make(0.3, sr, rng).noise({ dur: 0.22, f0: 350, fm: 1100, f1: 420, q: 1.6, gain: 0.8, attack: 0.1, shape: 1.2 }).done(0.05),
  hit_body: (sr, rng) => make(0.22, sr, rng).thump({ f0: 210, f1: 90, dur: 0.09, gain: 0.7, drive: 0.8 }).noise({ dur: 0.06, f0: 1100, f1: 450, q: 0.6, gain: 1.7, attack: 0.001 }).done(0.05),
  flame_on: (sr, rng) => make(0.9, sr, rng).noise({ dur: 0.85, f0: 260, fm: 900, f1: 500, q: 0.6, gain: 1, attack: 0.05, pink: true, flutter: 0.6, rate: 25, shape: 1.4 }).thump({ f0: 90, f1: 50, dur: 0.3, gain: 0.7, attack: 0.02 }).noise({ dur: 0.02, f0: 3500, gain: 0.4 }).done(0.2),
  steam: (sr, rng) => make(1.5, sr, rng).noise({ dur: 1.4, type: 'hp', f0: 1700, f1: 3400, gain: 0.7, attack: 0.03, shape: 1.6 }).noise({ dur: 0.5, f0: 700, f1: 1500, q: 0.7, gain: 0.6, attack: 0.01 }).ring({ f: 520, material: 'pipe', gain: 0.12, size: 0.4 }).done(0.3),
  explode: (sr, rng) => { const s = make(3.4, sr, rng); s.noise({ dur: 0.05, f0: 1800, f1: 600, q: 0.4, gain: 1.6, attack: 0.0006 }).thump({ f0: 120, f1: 24, dur: 1.5, gain: 1.7, drive: 2.5, fast: 3 }).noise({ dur: 2.2, type: 'lp', f0: 2400, f1: 70, gain: 1.6, shape: 2.6, attack: 0.004, pink: true }); s.friction({ at: 0.35, dur: 2.2, gain: 0.35, jitter: 0.5, rate: (u) => glide(60, 22, u), body: HULL }); rubble(s, 0.25, 30, 2, 0.13); return s.drive(2).room({ mix: 0.35, time: 1.4, size: 1.6 }).done(0.5); },

  splash_small: (sr, rng) => splash(sr, rng, 0.1), splash_big: (sr, rng) => splash(sr, rng, 0.9),
  flood: (sr, rng) => make(4.5, sr, rng).noise({ dur: 4.4, f0: 240, fm: 620, f1: 300, q: 0.5, gain: 1, attack: 0.9, shape: 1, pink: true, flutter: 0.35, rate: 10 }).noise({ dur: 4.2, type: 'hp', f0: 1500, gain: 0.18, attack: 1, shape: 1, flutter: 0.5, rate: 20 }).friction({ dur: 2.5, gain: 0.35, jitter: 0.3, rate: () => 17, body: HULL }).bubbles({ span: 4, count: 60, lo: 150, hi: 900, gain: 0.25, len: 0.06 }).done(0.6),
  thunder: (sr, rng) => { const s = make(5, sr, rng), near = rng() < 0.5; if (near) s.noise({ dur: 0.25, f0: 2600, f1: 500, q: 0.4, gain: 1.2, attack: 0.002, flutter: 0.8, rate: 70 }); s.noise({ at: near ? 0.03 : 0, dur: 4.8, type: 'lp', f0: near ? 900 : 380, f1: 60, gain: 1.8, attack: near ? 0.02 : 0.35, shape: 1.8, pink: true, flutter: 0.85, rate: 9 }).thump({ at: 0.05, f0: 70, f1: 27, dur: 1.6, gain: 0.8, attack: 0.06, fast: 2 }); return s.drive(1.4).done(1); },

  // The voice of the hull. One of these every so often is worth more than any drone.
  hull_groan: (sr, rng) => { const d = 2.4 + rng() * 1.6, s = make(d + 0.6, sr, rng), f = s.r(0.8, 1.25), a = s.r(16, 26), b = s.r(26, 55), bend = s.r(0.5, 1); return s.friction({ dur: d, gain: 0.9, jitter: 0.12, rate: (u) => glide(a, b, Math.sin(Math.PI * u * bend)), amp: (u) => Math.pow(Math.sin(Math.PI * u), 1.2), body: HULL.map(([h, q, g]) => [h * f, q, g]) }).friction({ at: d * 0.2, dur: d * 0.6, gain: 0.12, jitter: 0.1, rate: (u) => glide(170, 260, u) * f, body: [[520 * f, 20, 1], [1040 * f, 22, 0.5]] }).room({ mix: 0.6, time: 1.8, size: 1.8 }).done(0.5); },
  hull_knock: (sr, rng) => { const s = make(1.6, sr, rng), f = s.r(75, 140); s.thump({ f0: f, f1: f * 0.55, dur: 0.3, gain: 0.8, attack: 0.004 }).ring({ f, material: 'plate', gain: 0.35, hard: 0.25, size: 0.8 }); if (rng() < 0.5) s.thump({ at: s.r(0.25, 0.5), f0: f * 0.9, f1: f * 0.5, dur: 0.25, gain: 0.4, attack: 0.006 }); return s.room({ mix: 0.6, time: 1.4, size: 1.7 }).done(0.3); },
  pipe_tick: (sr, rng) => { const s = make(1.2, sr, rng), f = s.r(500, 1300), n = 1 + (rng() * 4 | 0); let t = 0; for (let i = 0; i < n; i++) { s.ring({ at: t, f: s.vary(f, 0.004), material: 'pipe', gain: s.r(0.2, 0.6), hard: 0.5, size: 0.2 }); t += s.r(0.09, 0.28); } return s.room({ mix: 0.5, time: 0.9, size: 1.3 }).done(0.2); },
  drip: (sr, rng) => { const s = make(1, sr, rng), f = s.r(700, 1500); s.bubbles({ at: 0.02, span: 0.001, count: 1, lo: f, hi: f, gain: 1, len: 0.05, rise: 0.8 }).noise({ dur: 0.004, f0: 3500, gain: 0.25, attack: 0.0005 }); if (rng() < 0.4) s.bubbles({ at: 0.1, span: 0.05, count: 1, lo: f * 1.4, hi: f * 1.4, gain: 0.4, len: 0.03 }); return s.room({ mix: 0.9, time: 1.1, size: 1.6 }).done(0.2); },
  chain: (sr, rng) => { const s = make(1.6, sr, rng); return s.scatter(12, 0, 1.1, (t) => s.ring({ at: t, f: s.r(900, 2300), material: 'tin', gain: s.r(0.1, 0.5), hard: 0.6, size: 0.7 })).room({ mix: 0.5, time: 1 }).done(0.2); },
  buoy_bell: (sr, rng) => { const s = make(3.4, sr, rng), f = 392; for (const t of [0, s.r(0.7, 1.2)]) s.ring({ at: t, f, material: 'pipe', gain: t ? 0.25 : 0.5, hard: 0.5, size: 1.8, spread: 0.004, modes: [0.5, 1, 1.19, 1.5, 2, 2.51, 3.01, 4.1] }); return s.done(0.5); },
  creak_wood: (sr, rng) => { const s = make(1.2, sr, rng), a = s.r(20, 40), b = s.r(50, 110); return s.friction({ dur: s.r(0.5, 1), gain: 0.8, jitter: 0.3, rate: (u) => glide(a, b, u), amp: (u) => Math.pow(Math.sin(Math.PI * u), 1.5), body: PLANK }).done(0.1); },

  // The engine: one stroke at a time, so the music can own the clock.
  piston: (sr, rng) => { const s = make(0.62, sr, rng), f = s.vary(1, 0.03); return s.thump({ f0: 105 * f, f1: 41, dur: 0.34, gain: 1.2, drive: 1.8, attack: 0.004 }).noise({ dur: 0.05, f0: 520, f1: 260, gain: 0.8, attack: 0.002 }).ring({ f: 146 * f, material: 'plate', gain: 0.18, size: 0.3, hard: 0.3 }).noise({ at: 0.2, dur: 0.22, f0: 1500, f1: 900, q: 0.8, gain: 0.16, attack: 0.06 }).done(0.08); },
  piston_off: (sr, rng) => { const s = make(0.42, sr, rng); return s.thump({ f0: 88, f1: 52, dur: 0.2, gain: 0.8, attack: 0.006 }).ring({ f: s.vary(290, 0.03), material: 'plate', gain: 0.16, size: 0.18, hard: 0.35 }).noise({ dur: 0.12, f0: 1900, f1: 1100, q: 0.9, gain: 0.14, attack: 0.03 }).done(0.06); },
  engine_die: (sr, rng) => {
    const s = make(6.5, sr, rng); let ph = 0, t = 0;
    s.layer(0, 5, (i, u) => { ph += glide(58, 9, Math.pow(u, 0.8)) / sr; return Math.tanh(2 * Math.sin(TAU * ph)) * 0.5 * Math.pow(1 - u, 0.8); });
    for (let i = 0; i < 9; i++) { t += 0.3 * Math.pow(1.2, i); if (t < 5) s.thump({ at: t, f0: 95 - i * 4, f1: 38, dur: 0.4, gain: 1.1 - i * 0.07, drive: 1.5 }).ring({ at: t, f: 150, material: 'plate', gain: 0.2, size: 0.5, hard: 0.4 }); }
    s.friction({ at: 0.6, dur: 4.2, gain: 0.7, jitter: 0.2, rate: (u) => glide(70, 9, u), body: HULL }).noise({ dur: 4.5, type: 'lp', f0: 1800, f1: 90, gain: 0.6, attack: 0.05, shape: 1.3, pink: true });
    return s.thump({ at: 5.05, f0: 80, f1: 27, dur: 1, gain: 1.3, drive: 1 }).ring({ at: 5.05, f: 88, material: 'plate', gain: 0.4, size: 0.9 }).done(0.6);
  },
  engine_start: (sr, rng) => { const s = make(4, sr, rng); let ph = 0; s.layer(0, 3.8, (i, u) => { ph += glide(12, 54, smooth(u)) / sr; return Math.tanh(2 * Math.sin(TAU * ph)) * 0.45 * smooth(u * 3) * smooth((1 - u) * 4); }); let t = 0.2; for (let i = 0; i < 8; i++) { s.thump({ at: t, f0: 95, f1: 40, dur: 0.35, gain: 0.7 + i * 0.05, drive: 1.5 }); t += 0.62 * Math.pow(0.9, i); } return s.noise({ dur: 3.5, type: 'lp', f0: 150, f1: 900, gain: 0.5, attack: 1.5, shape: 0.8, pink: true }).done(0.4); },

  // Music's percussion: something very large, struck far away.
  pound: (sr, rng) => { const s = make(1.5, sr, rng), f = s.vary(74, 0.03); return s.thump({ f0: f * 1.5, f1: f * 0.62, dur: 0.95, gain: 1.1, drive: 0.8, attack: 0.004, fast: 4 }).noise({ dur: 0.1, f0: 340, f1: 160, gain: 0.7, attack: 0.002, pink: true }).ring({ f: f * 2.1, material: 'plate', gain: 0.07, size: 0.5, hard: 0.2 }).room({ mix: 0.4, time: 1, size: 1.6 }).done(0.3); },
  pound_soft: (sr, rng) => { const s = make(1, sr, rng), f = s.vary(66, 0.03); return s.thump({ f0: f * 1.3, f1: f * 0.75, dur: 0.6, gain: 0.8, attack: 0.012, fast: 3 }).noise({ dur: 0.07, f0: 260, gain: 0.3, attack: 0.006, pink: true }).room({ mix: 0.35, time: 0.8, size: 1.5 }).done(0.2); },
  heart: (sr, rng) => { const s = make(0.5, sr, rng), f = s.vary(1, 0.04); return s.thump({ f0: 88 * f, f1: 44, dur: 0.14, gain: 1, attack: 0.008, fast: 3 }).thump({ at: 0.155, f0: 104 * f, f1: 56, dur: 0.11, gain: 0.7, attack: 0.008, fast: 3 }).filter('lp', 320).done(0.05); },

  // Loops.
  alarm: (sr) => { const s = make(3.2, sr, () => 0.5), f = new Svf(sr).set(900, 0.8); let ph = 0; return s.layer(0, 3.2, (i) => { const t = (i / sr) % 1.6, hz = t < 0.62 ? 311 : 233, on = t < 1.34 ? smooth(t / 0.03) * smooth((1.34 - t) / 0.06) : 0, gate = t < 0.62 ? 1 : smooth((t - 0.62) / 0.02); ph += hz / sr; f.step(Math.tanh(3 * Math.sin(TAU * ph) + 1.2 * Math.sin(TAU * 2 * ph))); return (f.bp + f.lp * 0.3) * on * gate; }).out; },
  flame_loop: (sr, rng) => make(2.5, sr, rng).noise({ dur: 2.5, f0: 420, q: 0.5, gain: 0.8, attack: 0.001, shape: 0, pink: true, flutter: 0.7, rate: 30 }).noise({ dur: 2.5, type: 'hp', f0: 2200, gain: 0.12, attack: 0.001, shape: 0, flutter: 0.9, rate: 60 }).out,
  steam_loop: (sr, rng) => make(2.5, sr, rng).noise({ dur: 2.5, type: 'hp', f0: 2300, gain: 0.5, attack: 0.001, shape: 0, flutter: 0.2, rate: 20 }).noise({ dur: 2.5, f0: 1100, q: 0.8, gain: 0.35, attack: 0.001, shape: 0 }).out,
  crane_loop: (sr, rng) => { const s = make(2.5, sr, rng); let ph = 0; s.layer(0, 2.5, () => { ph += 62 / sr; return (Math.sin(TAU * ph) + 0.6 * Math.sin(TAU * 3 * ph + 0.4) + 0.4 * Math.sin(TAU * 7 * ph) + 0.25 * Math.sin(TAU * 13 * ph)) * 0.25; }); for (let i = 0; i < 20; i++) s.ring({ at: i * 0.12, f: s.vary(780, 0.05), material: 'tin', gain: 0.16, size: 0.3 }); return s.noise({ dur: 2.5, f0: 900, q: 0.6, gain: 0.15, attack: 0.001, shape: 0 }).out; },
  arc_loop: (sr, rng) => { const s = make(2.2, sr, rng); let ph = 0; return s.layer(0, 2.2, () => { ph += 100 / sr; const w = Math.sin(TAU * ph); return (Math.pow(Math.abs(w), 8) - 0.27) * 0.6 + Math.sin(TAU * ph * 12.01) * 0.05; }).noise({ dur: 2.2, type: 'hp', f0: 3000, gain: 0.08, attack: 0.001, shape: 0, flutter: 0.9, rate: 50 }).out; },
};
