// Turns written words into mouth movements: crude spelling rules, a list of phonemes, then the tract.
// The aim is speech that is almost understood. The captions carry the meaning.
import { Sound, clamp, lerp, hash } from './core.js';
import { renderTract, VOWELS } from './tract.js';

// t: length in ms, f: formants, v: voice, b: breath, z: [gain, hz, q] hiss, hold: ms of closure before a burst.
const P = {
  i: v(110, 'i'), I: v(75, 'I'), E: v(85, 'e'), e: v(110, 'E'), A: v(110, 'A'), a: v(120, 'a'), o: v(120, 'o'), O: v(110, 'O'), u: v(110, 'u'), U: v(80, 'U'), V: v(80, 'V'), R: v(100, 'R'), '@': v(50, '@', 0.75),
  m: { t: 70, f: VOWELS.m, v: 0.45, b: 0.25 }, n: { t: 60, f: VOWELS.n, v: 0.45, b: 0.25 }, N: { t: 70, f: VOWELS.N, v: 0.4, b: 0.25 },
  l: { t: 60, f: [360, 1050, 2700], v: 0.7, b: 0.5 }, r: { t: 60, f: [420, 1200, 1600], v: 0.7, b: 0.5 }, w: { t: 60, f: [310, 700, 2200], v: 0.7, b: 0.5 }, y: { t: 50, f: [280, 2200, 2950], v: 0.7, b: 0.5 },
  h: { t: 60, f: null, v: 0, b: 1.1 },
  s: { t: 95, f: [320, 1600, 2600], v: 0, b: 0.05, z: [0.4, 6200, 1.6] }, S: { t: 95, f: [320, 1900, 2500], v: 0, b: 0.15, z: [0.4, 3100, 1.8] }, f: { t: 85, f: [320, 1100, 2200], v: 0, b: 0.2, z: [0.16, 5200, 0.6] }, T: { t: 75, f: [320, 1400, 2500], v: 0, b: 0.2, z: [0.13, 5800, 0.7] },
  z: { t: 75, f: [300, 1600, 2600], v: 0.4, b: 0.05, z: [0.22, 5800, 1.6] }, v: { t: 55, f: [300, 1100, 2200], v: 0.5, b: 0.1, z: [0.07, 4800, 0.6] }, D: { t: 45, f: [300, 1400, 2500], v: 0.5, b: 0.1, z: [0.06, 5200, 0.7] },
  p: stop([260, 800, 2200], 0, 1100, 1), b: stop([240, 800, 2200], 0.2, 900, 1), t: stop([260, 1750, 2600], 0, 4600, 1.2), d: stop([240, 1700, 2600], 0.2, 3800, 1.2), k: stop([260, 1950, 2300], 0, 2000, 2), g: stop([240, 1900, 2300], 0.2, 1800, 2),
};
function v(t, key, amp = 1) { return { t, f: VOWELS[key], v: amp, b: 1, vowel: true }; }
function stop(f, voiced, hz, q) { return { t: 22, hold: 50, f, v: voiced, b: voiced ? 0.2 : 0.9, z: [voiced ? 0.2 : 0.35, hz, q], held: voiced }; }

const WORDS = { the: 'D@', a: '@', of: 'Vv', you: 'yu', was: 'wVz', are: 'ar', to: 'tu', we: 'wi', me: 'mi', he: 'hi', she: 'Si', be: 'bi', i: 'aI', my: 'maI', they: 'DeI', have: 'hAv', one: 'wVn', said: 'sEd', come: 'kVm', some: 'sVm', who: 'hu', do: 'du', here: 'hIr', there: 'DEr', what: 'wVt', where: 'wEr', your: 'yor', no: 'noU', so: 'soU', go: 'goU', is: 'Iz', his: 'hIz', has: 'hAz', as: 'Az', door: 'dor', dark: 'dark', light: 'laIt', were: 'wR', into: 'Intu', people: 'pip@l', water: 'wOt@r', hello: 'hEloU', hey: 'heI', 'over': 'oUv@r', eye: 'aI', eyes: 'aIz', love: 'lVv', mother: 'mVD@r', home: 'hoUm', warm: 'worm' };
const RULES = [['tion', 'S@n'], ['ight', 'aIt'], ['ough', 'O'], ['augh', 'A'], ['igh', 'aI'], ['tch', 'tS'], ['sh', 'S'], ['ch', 'tS'], ['th', 'T'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['ng', 'N'], ['qu', 'kw'], ['kn', 'n'], ['wr', 'r'], ['ee', 'i'], ['ea', 'i'], ['oo', 'u'], ['ou', 'aU'], ['ow', 'oU'], ['ai', 'eI'], ['ay', 'eI'], ['oa', 'oU'], ['oy', 'oI'], ['oi', 'oI'], ['au', 'O'], ['aw', 'O'], ['ew', 'yu'], ['er', '@r'], ['ir', 'R'], ['ur', 'R'], ['ar', 'ar'], ['or', 'or'], ['all', 'Ol'], ['a', 'A'], ['e', 'E'], ['i', 'I'], ['o', 'O'], ['u', 'V'], ['y', 'i'], ['c', 'k'], ['j', 'dZ'], ['x', 'ks'], ['q', 'k'], ['Z', 'z']];
const LONG = { a: 'eI', e: 'i', i: 'aI', o: 'oU', u: 'u' };

export function phonemes(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (WORDS[w]) return WORDS[w];
  let out = '', i = 0;
  while (i < w.length) {
    if (i > 0 && i === w.length - 1 && w[i] === 'e') break; // silent e
    if (w[i] === w[i + 1] && !'eo'.includes(w[i])) { i++; continue; }
    if (LONG[w[i]] && w[i + 2] === 'e' && i + 3 === w.length && !LONG[w[i + 1]]) { out += LONG[w[i]]; i++; continue; }
    const rule = RULES.find(([s]) => w.startsWith(s, i));
    out += rule ? rule[1] : P[w[i]] ? w[i] : ''; i += rule ? rule[0].length : 1;
  }
  return out.replace(/Z/g, 'z');
}

// style: 'whisper' | 'mutter' | 'plain' | 'shout'
const STYLES = { whisper: { pace: 1.25, clear: 0.9, tilt: 2500, voice: 0, breath: 1.3 }, mutter: { pace: 0.8, clear: 0.55, tilt: 1300, voice: 0.8, breath: 0.35 }, plain: { pace: 0.92, clear: 0.85, tilt: 2300, voice: 1, breath: 0.25 }, memory: { pace: 1.1, clear: 0.8, tilt: 1700, voice: 0.8, breath: 0.7 }, intercom: { pace: 0.95, clear: 1, tilt: 3600, voice: 1, breath: 0.2 }, shout: { pace: 1.0, clear: 1, tilt: 5200, voice: 1, breath: 0.35 } };
const REST = VOWELS['@'];

function segments(text, st, rng) {
  const segs = [{ t: 0.03, f: REST, v: 0, b: 0, z: null, pitch: 1 }], words = text.split(/\s+/).filter(Boolean).slice(0, 26);
  words.forEach((word, wi) => {
    const strong = word.replace(/[^a-z]/gi, '').length > 3 || rng() < 0.25, list = phonemes(word); let first = true;
    for (let i = 0; i < list.length; i++) {
      const p = P[list[i]]; if (!p) continue;
      const accent = p.vowel && first && strong ? 1 : 0; if (p.vowel) first = false;
      const pitch = 1 + accent * (0.1 + rng() * 0.12), len = (p.t / 1000) * st.pace * (accent ? 1.25 : 1) * (0.88 + rng() * 0.24), amp = accent || !p.vowel ? 1 : 0.72;
      if (p.hold) segs.push({ t: (p.hold / 1000) * st.pace, f: p.f, v: p.held, b: 0, z: null, pitch });
      const f = p.f || (P[list[i + 1]]?.f ?? REST);
      segs.push({ t: len, f: f.map((x, j) => lerp(REST[j], x, st.clear)), v: p.v * amp, b: p.b * amp, z: p.z ? [p.z[0] * st.clear, p.z[1], p.z[2]] : null, pitch });
    }
    const end = /[.!?…]/.test(word) ? 0.26 : /[,;:]/.test(word) ? 0.15 : 0.012;
    segs.push({ t: end * st.pace, f: REST, v: end > 0.1 ? 0 : 0.35, b: 0, z: null, pitch: /\?/.test(word) ? 1.25 : 0.9, last: wi === words.length - 1 });
  });
  segs.push({ t: 0.08, f: REST, v: 0, b: 0, z: null, pitch: 0.85 });
  return segs;
}

// Renders a line. `who` is a throat as in voices.js. The result is about 0.8 at its peak.
export function speak(text, who, sr, rng, style = 'mutter') {
  const st = STYLES[style] || STYLES.mutter, segs = segments(text || 'mm hm', st, rng), step = 1 / 400; let total = 0;
  for (const s of segs) total += s.t;
  const dur = Math.min(total, 6.5), n = Math.ceil(dur / step) + 2, track = new Float32Array(n * 9);
  // Walk the segments, letting the tongue lag behind its targets: that slur is most of what makes it a mouth.
  let si = 0, left = segs[0].t, cur = [...REST], V = 0, B = 0, G = 0, zf = 4000, zq = 1, pitch = 1;
  for (let i = 0; i < n; i++) {
    while (left <= 0 && si < segs.length - 1) { si++; left += segs[si].t; }
    const s = segs[si], next = segs[Math.min(si + 1, segs.length - 1)], ahead = left < 0.03 ? 0.4 : 0, ka = 0.17, kv = s.v === 0 && s.t < 0.08 ? 0.45 : 0.3;
    for (let j = 0; j < 3; j++) cur[j] += (lerp(s.f[j], next.f[j], ahead) - cur[j]) * ka;
    V += (s.v - V) * kv; B += (s.b - B) * 0.35; G += ((s.z ? s.z[0] : 0) - G) * 0.42; pitch += (s.pitch - pitch) * 0.07;
    if (s.z) { zf = s.z[1]; zq = s.z[2]; }
    track.set([cur[0], cur[1], cur[2], V, B, G, zf, zq, pitch], i * 9); left -= step;
  }
  const look = (c) => (t) => { const x = clamp(t / step, 0, n - 1.001), k = Math.floor(x) * 9; return lerp(track[k + c], track[Math.min(k + 9, n * 9 - 9) + c], x % 1); };
  const [f1, f2, f3, lv, lb, lg, lf, lq, lp] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(look), sway = hash(text) % 7, lift = style === 'shout' ? 1.7 : 1;
  const x = renderTract({ sr, dur, rng, size: who.size, narrow: style === 'whisper' ? 1.25 : 1.05, jitter: 0.01, oq: style === 'mutter' ? 0.7 : 0.58, tilt: st.tilt * (0.8 + who.edge * 0.6), rough: who.edge * 0.18, bright: { shout: 1.6, plain: 0.6, intercom: 1 }[style] || 0,
    f0: (t) => who.f0 * lift * lp(t) * (1.1 - 0.2 * t / dur) * (1 + 0.03 * Math.sin(t * 5.1 + sway)), voice: (t) => lv(t) * st.voice, breath: (t) => lb(t) * st.breath * (0.6 + who.breath), formants: (t) => [f1(t), f2(t), f3(t)], fric: (t) => [lg(t) * (style === 'mutter' ? 0.5 : 0.8), lf(t), lq(t)] });
  let p = 1e-6; for (const a of x) p = Math.max(p, Math.abs(a));
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh((x[i] / p) * 1.6) * 0.85;
  return style === 'intercom' ? loudspeaker(x, sr, rng) : x;
}

// A cheap horn on a steel wall: narrow, overdriven, with a switch at either end and the wire hissing in between.
function loudspeaker(x, sr, rng) {
  const s = new Sound(x.length / sr + 0.45, sr, rng() * 1e9), d = s.out.length / sr;
  s.add(x, 0.22, 1).filter('hp', 480).filter('lp', 2500).drive(3.2);
  s.noise({ dur: d, f0: 1500, q: 0.6, gain: 0.05, shape: 0, attack: 0.01, flutter: 0.7, rate: 14 }).scatter(Math.round(d * 9), 0.05, d - 0.1, (t) => s.noise({ at: t, dur: 0.003, f0: 2000, gain: 0.3 * rng(), attack: 0.0003 }));
  s.noise({ dur: 0.02, f0: 900, gain: 0.8, attack: 0.0006 }).ring({ at: 0.01, f: 620, material: 'tin', gain: 0.12, size: 0.5 }).noise({ at: d - 0.06, dur: 0.02, f0: 800, gain: 0.7, attack: 0.0006 });
  return s.filter('hp', 420).done(0.02);
}
