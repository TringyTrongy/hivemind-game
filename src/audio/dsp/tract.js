// A mouth. A glottis (or only breath) drives five resonances in a row, as in a classic formant synthesiser.
// Everything that speaks, sings, screams or whispers in the game goes through here.
import { TAU, clamp, Svf } from './core.js';

const STEP = 32; // samples between control points

class Resonator {
  constructor(sr) { this.sr = sr; this.y1 = 0; this.y2 = 0; }
  set(f, bw) {
    const c = -Math.exp(-TAU * bw / this.sr), b = 2 * Math.exp(-Math.PI * bw / this.sr) * Math.cos(TAU * Math.min(f, this.sr * 0.47) / this.sr);
    this.b = b; this.c = c; this.a = 1 - b - c;
  }
  step(x) { const y = this.a * x + this.b * this.y1 + this.c * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}

// Formants of a neutral adult mouth, Hz. `size` scales them (a big man about 0.9, a small woman 1.15).
export const VOWELS = {
  a: [760, 1180, 2500], A: [700, 1700, 2450], e: [530, 1840, 2480], E: [440, 2100, 2650], i: [290, 2250, 3000], I: [390, 1990, 2550], o: [500, 860, 2400], O: [610, 950, 2420],
  u: [320, 820, 2240], U: [440, 1020, 2240], V: [640, 1190, 2390], R: [480, 1300, 1700], '@': [500, 1450, 2450], m: [260, 1050, 2100], n: [270, 1500, 2300], N: [280, 2000, 2700], l: [360, 1100, 2700],
};
const WIDTH = [70, 95, 140, 220, 300];

// All of f0, voice, breath, tilt, rough, oq, formants, fric are functions of time in seconds (or plain numbers).
// `bright` lifts everything above about 1.5 kHz: effort, a mouth wide open.
//   formants(t) -> [f1, f2, f3]; fric(t) -> [gain, hz, q] or null
// With `loop` the tract runs twice and keeps the second pass, so periodic controls give a seamless loop.
export function renderTract({ sr, dur, rng, f0, voice = 1, breath = 0, tilt = 3000, rough = 0, oq = 0.6, formants, fric = null, size = 1, jitter = 0.006, narrow = 1, nasal = 0, bright = 0, loop = false }) {
  const n = Math.round(dur * sr), out = new Float32Array(n), at = (v, t) => (typeof v === 'function' ? v(t) : v);
  const bank = WIDTH.map(() => new Resonator(sr)), hiss = new Svf(sr), noise = new Float32Array(n);
  for (let i = 0; i < n; i++) noise[i] = rng() * 2 - 1;
  let scale = 1;
  if (loop) { let turns = 0; for (let i = 0; i < n; i += STEP) turns += (at(f0, i / sr) * Math.min(STEP, n - i)) / sr; scale = Math.round(turns) / turns; }
  let phase = 0, cycle = 0, amp = 1, wobble = 1, low = 0, low2 = 0, prevBreath = 0, shine = 0; const edge = 1 - Math.exp(-TAU * 1900 / sr);
  for (let pass = loop ? 0 : 1; pass < 2; pass++) {
    if (loop) { phase = 0; cycle = 0; }
    let F = at(f0, 0) * scale, V = at(voice, 0), B = at(breath, 0), G = 0, dF = 0, dV = 0, dB = 0, dG = 0, O = 0.6, k = 0.5, R = 0;
    for (let i = 0; i < n; i++) {
      if (i % STEP === 0) {
        const t = i / sr, t2 = Math.min(dur, (i + STEP) / sr), fm = at(formants, t);
        dF = (at(f0, t2) * scale - F) / STEP; dV = (at(voice, t2) - V) / STEP; dB = (at(breath, t2) - B) / STEP;
        O = clamp(at(oq, t), 0.3, 0.92); R = at(rough, t); k = 1 - Math.exp(-TAU * clamp(at(tilt, t), 100, sr * 0.45) / sr);
        const four = Math.max(3400, fm[2] + 700);
        bank.forEach((b, j) => b.set((j < 3 ? fm[j] : j === 3 ? four : four + 950) * size, WIDTH[j] * narrow * (1 + (j === 0 ? B * 0.8 : 0))));
        const fr = fric && fric(t); if (fr) { hiss.set(fr[1], fr[2]); dG = (fr[0] - G) / STEP; } else dG = -G / STEP;
      }
      F += dF; V += dV; B += dB; G += dG;
      const step = (F * wobble) / sr; phase += step;
      if (phase >= 1) {
        phase -= 1; cycle++;
        wobble = 1 + (loop ? 0 : (rng() - 0.5) * 2 * (jitter + R * 0.06));
        amp = 1 - R * (cycle & 1 ? 0.75 : 0) - (loop ? 0 : rng() * R * 0.45);
      }
      // Slope of the airflow: a rounded opening, then a snap shut, softened over one sample.
      let g = 0; const u = phase / O;
      if (u < 1) g = 2 * u - 3 * u * u;
      const d = (phase - O) / step; if (d > -1 && d < 0) g += (0.5 + d * 0.5) * (1 + d); else if (d >= 0 && d < 1) g -= 0.5 * (1 - d) * (1 - d);
      low += (g - low) * k; low2 += (low - low2) * Math.min(1, k * 2.2);
      const puff = noise[i], air = (puff - prevBreath * 0.55) * (V > 0.05 && phase > O ? 0.55 : 1); prevBreath = puff;
      let y = low2 * amp * V + air * B * 0.12;
      for (const b of bank) y = b.step(y);
      if (bright) { shine += (y - shine) * edge; y += (y - shine) * bright; }
      if (nasal) y = y * (1 - nasal) + low2 * amp * V * nasal * 0.4;
      if (G > 1e-5 || dG > 0) { hiss.step(puff); y += hiss.bp * G; }
      if (pass === 1) out[i] = y;
    }
  }
  return out;
}

// Interpolates between keyframes [[t, value], ...] with rounded corners. Values may be arrays.
export function keys(list) {
  return (t) => {
    let i = 0; while (i < list.length - 1 && list[i + 1][0] <= t) i++;
    const [t0, a] = list[i], [t1, b] = list[Math.min(i + 1, list.length - 1)];
    if (t <= t0 || t1 === t0) return a;
    let k = clamp((t - t0) / (t1 - t0), 0, 1); k = k * k * (3 - 2 * k);
    return Array.isArray(a) ? a.map((v, j) => v + (b[j] - v) * k) : a + (b - a) * k;
  };
}
