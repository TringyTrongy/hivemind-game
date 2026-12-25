// Runs in the page opened by tools/audio.mjs. Plays the real AudioEngine into an OfflineAudioContext and measures the result.
import { AudioEngine } from '../src/audio/audio.js';
import { render } from '../src/audio/dsp/render.js';
import { CATALOG, VOICE_LOUD } from '../src/audio/dsp/catalog.js';
import { loudest, integrated, peak } from '../src/audio/dsp/measure.js';
import { throat } from '../src/audio/people.js';
import { createSim } from '../src/sim/sim.js';
import { LEVELS } from '../src/levels/index.js';
import { makeRng } from '../src/sim/rng.js';

const RATE = 44100, made = new Map();
const cached = (job) => { if (!made.has(job.key)) made.set(job.key, render(job)); return made.get(job.key); };

// ---- measuring ----
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; for (let k = 0; k < len / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += len) { const j = i + len / 2, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
}
function spectrum(x, at, size) { const re = new Float64Array(size), im = new Float64Array(size); for (let i = 0; i < size; i++) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)); fft(re, im); const m = new Float64Array(size / 2); for (let i = 0; i < size / 2; i++) m[i] = Math.hypot(re[i], im[i]) / size * 4; return m; }
const mono = (c) => (c.length < 2 ? c[0] : c[0].map((v, i) => (v + c[1][i]) / 2));

function measure(channels, sr) {
  const x = mono(channels), n = x.length; let dc = 0, nan = 0, over = 0, up = 0, down = 0, low = 0, all = 0, quiet = 0;
  for (const c of channels) for (const v of c) { if (!Number.isFinite(v)) nan++; if (Math.abs(v) >= 0.999) over++; }
  for (const v of x) dc += v / n;
  for (let i = 0; i + 4096 <= n; i += 4096) { const m = spectrum(x, i, 4096); for (let k = 1; k < 2048; k++) { const e = m[k] * m[k], f = k * sr / 4096; up += e * f; down += e; all += e; if (f < 120) low += e; } }
  const w = Math.round(sr * 0.1); let blocks = 0; for (let i = 0; i + w <= n; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(x[j])); blocks++; if (p < 0.004) quiet++; }
  const pk = Math.max(...channels.map(peak)), edge = (a, b) => { let p = 0; for (let i = a; i < b; i++) p = Math.max(p, Math.abs(x[i] || 0)); return p / (pk || 1); };
  return { sec: +(n / sr).toFixed(2), peak: +pk.toFixed(3), max: +loudest(channels, sr).toFixed(1), avg: +integrated(channels, sr).toFixed(1), centroid: Math.round(up / (down || 1)), low: Math.round(100 * low / (all || 1)), dc: +dc.toFixed(5), nan, over, start: +edge(0, 2).toFixed(3), end: +edge(n - 3, n).toFixed(3), quiet: Math.round(100 * quiet / Math.max(1, blocks)) };
}

// ---- pictures: log frequency 40 Hz to 14 kHz, 70 dB range, with the loudness drawn under it ----
function draw(g, x, sr, X, Y, W, H, name, top = null) {
  const size = x.length / sr > 8 ? 8192 : 2048, img = g.createImageData(W, H), hop = Math.max(1, (x.length - size * 0.5) / W), rows = Array.from({ length: H }, (_, r) => 40 * Math.pow(350, 1 - r / H) * size / sr); let ref = top || 1e-9; const cols = [];
  for (let c = 0; c < W; c++) { const m = spectrum(x, Math.max(0, Math.round(c * hop - size / 4)), size); cols.push(m); if (!top) for (const v of m) ref = Math.max(ref, v); }
  cols.forEach((m, c) => rows.forEach((k, r) => { const k1 = Math.max(k * 1.02, k + 1), a = Math.floor(k); let v = 0; for (let i = a; i < k1; i++) v = Math.max(v, m[i] || 0); const u = Math.max(0, Math.min(1, 1 + 20 * Math.log10(v / ref + 1e-9) / 70)), o = (r * W + c) * 4; img.data[o] = 255 * Math.pow(u, 1.5); img.data[o + 1] = 255 * Math.pow(u, 2.6); img.data[o + 2] = 255 * Math.min(1, Math.sin(u * 2.6) * 0.75); img.data[o + 3] = 255; }));
  g.putImageData(img, X, Y); g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(name, X + 4, Y + 12); g.fillStyle = '#7f7'; for (const f of [100, 1000, 5000]) { const y = Y + H * (1 - Math.log(f / 40) / Math.log(350)); g.fillText('-' + (f >= 1000 ? f / 1000 + 'k' : f), X, y + 3); }
  g.fillStyle = '#9ad'; const w = Math.max(1, Math.floor(x.length / W)); for (let c = 0; c < W; c++) { let p = 0; for (let i = c * w; i < c * w + w; i++) p = Math.max(p, Math.abs(x[i] || 0)); const h = Math.max(0, 1 + 20 * Math.log10(p + 1e-6) / 60) * 18; g.fillRect(X + c, Y + H + 20 - h, 1, h); }
}
export function sheet(list, W = 300, H = 170, across = 4) {
  const c = document.createElement('canvas'), rows = Math.ceil(list.length / across); c.width = across * (W + 6); c.height = rows * (H + 26); const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
  list.forEach(([name, x, sr], i) => draw(g, x, sr, (i % across) * (W + 6), Math.floor(i / across) * (H + 26), W, H, name)); return c.toDataURL('image/png').split(',')[1];
}
function wav(channels, sr) {
  const n = channels[0].length, k = channels.length, b = new DataView(new ArrayBuffer(44 + n * k * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); b.setUint32(4, 36 + n * k * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, k, true); b.setUint32(24, sr, true); b.setUint32(28, sr * k * 2, true); b.setUint16(32, k * 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * k * 2, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) b.setInt16(44 + (i * k + c) * 2, Math.max(-1, Math.min(1, channels[c][i])) * 32767, true);
  const u = new Uint8Array(b.buffer); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t);
}

// ---- a stage with nobody on it ----
export function stage({ theme = 'lab', mass = 3, eaten = 0, engine = true, humans = [], ...more } = {}) {
  const r = makeRng(mass * 7 + 3), sim = { t: 1, tick: 0, level: { theme, deck: 1 }, engine, alarm: false, status: 'play', humans, props: [], doors: [], devices: [], lamps: [], hazards: [], movers: [], rovs: [], stats: { eaten, names: [] }, control: { mode: 'body', id: null, ids: [] }, camera: { x: 0, y: 0, zoom: 1 }, blocked: () => false, solidAt: (c, y) => Math.abs(c) > 9 || Math.abs(y) > 4, waterAt: () => null,
    creature: { x: 0, y: 0, vx: 0, vy: 0, mass, lights: Array.from({ length: mass }, (_, i) => ({ seed: r(), hue: r(), who: i ? 'person ' + i : null })), tendrils: [], alive: true, dim: 0, hurt: 0, seen: 0, speed: 0, grip: 1, inWater: false }, ...more };
  sim.byId = (id) => sim.humans.find((h) => h.id === id); return sim;
}
export const person = (id, more = {}) => ({ id, name: id, kind: 'hand', x: 3, y: 1, vx: 0, vy: 0, h: 1.75, alive: true, alert: 0, fear: 0, state: 'idle', pose: 'stand', host: false, ...more });

// Plays `seconds` of a scene. act(sim, t, emit) changes the state twenty times a second.
export async function scene(sim, seconds, act = () => {}, { step = 0.05, volumes = {} } = {}) {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE), audio = new AudioEngine({ context: ctx, sync: true, render: cached }); let most = 0, singers = 0; const complaints = [];
  audio.trouble = (e) => complaints.push(String(e?.stack || e).slice(0, 400));
  audio.setLevel(sim); await audio.start(); for (const [k, v] of Object.entries(volumes)) audio.setVolume(k, v);
  await new Promise((ok) => setTimeout(ok, 60)); // the story module loads on the side
  let t = 0; const tick = () => { const events = [], emit = (type, x = 0, y = 0, more = {}) => events.push({ type, x, y, ...more }); if (!sim.step) sim.t += step; act(sim, t, emit, events); audio.frame(sim, events, step); t += step; const r = audio.report(); most = Math.max(most, r.voices + r.loops); singers = Math.max(singers, r.singers); };
  tick();
  for (let k = 1; k * step < seconds - 0.01; k++) ctx.suspend(k * step).then(() => { try { tick(); } catch (e) { complaints.push(String(e.stack)); } ctx.resume(); });
  const b = await ctx.startRendering(), channels = [b.getChannelData(0), b.getChannelData(1)];
  return { channels, info: { ...measure(channels, RATE), voices: most, singers, mb: +(audio.report().bytes / 1048576).toFixed(1), complaints: complaints.slice(0, 3) } };
}

// ---- every single sound, dry, at the level it is played ----
export function effects(filter = '') {
  const rows = [], cells = [];
  const put = (name, r, loud) => { const g = Math.min(Math.pow(10, (loud - r.loud) / 20), 1 / r.peak), x = r.channels.map((c) => c.map((v) => v * g)); rows.push({ name, ...measure(x, r.rate), raw: +r.loud.toFixed(1), ms: r.ms }); cells.push([name, x[0], r.rate]); };
  for (const [n, c] of Object.entries(CATALOG)) if (n.includes(filter)) for (let t = 0; t < c.takes; t++) put(n + '#' + t, cached({ key: n + '#' + t, type: 'fx', name: n, take: t, rate: c.rate }), c.loud);
  if (!filter) for (const [id, kind] of [['jiayi', 'tech'], ['dragan', 'cook'], ['goran', 'guard'], ['captain', 'captain']]) { const who = throat({ id, name: id, kind }); for (const k of ['run', 'held', 'gasp', 'grunt', 'groan', 'smothered', 'short', 'breath_in', 'breath_out', 'tune']) put(`${k}-${id}`, cached({ key: `cry-${k}-${who.id}`, type: 'cry', kind: k, who, rate: 22050 }), VOICE_LOUD[k] ?? -27); for (const [s, text] of [['mutter', 'Is it Tuesday? It feels like Tuesday.'], ['shout', 'Get away! Get away from it!'], ['whisper', 'I hum, and the walls tell me things.'], ['intercom', 'Midnight, all decks. Watch change is done.']]) put(`${s}-${id}`, cached({ key: `speech-${s}-${who.id}-x`, type: 'speech', text, who, style: s, rate: 22050 }), VOICE_LOUD[s] ?? -25); }
  return { rows, cells };
}
export function sounds(jobs) { return jobs.map((j) => { const r = cached(j); return [j.key, r.channels[0], r.rate, r]; }); }

// ---- the scenes that matter ----
const calm = (o) => [stage(o), 60, () => {}];
export const SCENES = {
  one: () => calm({ mass: 1 }), three: () => calm({ mass: 3, eaten: 1 }), six: () => calm({ mass: 6, eaten: 4, theme: 'quarters' }), twelve: () => calm({ mass: 12, eaten: 14, theme: 'moonpool', engine: false }),
  engine: () => { const s = stage({ mass: 6, eaten: 5, theme: 'engine' }); return [s, 60, (sim, t, emit) => { if (Math.abs(t - 25) < 0.025) { sim.engine = false; emit('engine', 0, 0, { on: false }); } }]; },
  stalk: () => { const p = person('nilo', { x: 7, vx: 0 }); return [stage({ mass: 5, eaten: 4, theme: 'quarters', humans: [p] }), 60, (sim, t) => { p.x = 7 - Math.min(5, t * 0.12); p.fear = Math.min(0.5, t / 60); sim.creature.dim = t > 20 ? 1 : 0; sim.creature.speed = 1; }]; },
  fight: () => { const g = [person('goran', { kind: 'guard', x: 6, state: 'attack', alert: 1 }), person('hollis', { kind: 'guard', x: -7, state: 'attack', alert: 1 })]; return [stage({ mass: 7, eaten: 6, theme: 'hold', engine: false, humans: g }), 60, (sim, t, emit) => { const on = t > 4 && t < 38; for (const h of g) { h.state = on ? 'attack' : 'idle'; h.alert = on ? 1 : 0; } sim.creature.seen = on ? 1 : 0; sim.creature.speed = on ? 9 : 2; const k = Math.round(t * 20); if (on && k % 11 === 0) emit('shot', g[k % 2].x, 0, { kind: 'carbine' }); if (on && k % 130 === 0) emit('slam', 2, 1, { power: 0.8, kind: 'human' }); if (on && k % 170 === 0) emit('scream', 5, 0, { id: 'goran' }); if (on && k % 4 === 0) emit('grip', 0, 1); }]; },
  eat: () => { const p = person('dragan', { x: 3, kind: 'cook' }); return [stage({ mass: 4, eaten: 3, theme: 'quarters', humans: [p] }), 24, (sim, t, emit) => { const at = (q) => Math.abs(t - q) < 0.025, c = sim.creature; if (at(8)) { emit('whip', 0, 0, { hit: true }); emit('grab', 3, 0, { kind: 'human', id: 'dragan' }); emit('scream', 3, -1, { id: 'dragan', held: true }); c.grab = { kind: 'human', id: 'dragan' }; } if (at(9.4)) { emit('eat_start', 0, 0, { id: 'dragan' }); c.grab = null; } if (at(10.1)) { p.gone = true; p.alive = false; c.mass++; c.lights.push({ seed: 0.777, hue: 0.4, who: 'Dragan Ilić' }); sim.stats.eaten++; emit('light_gain'); emit('eat', 0, 0, { who: 'Dragan Ilić', kind: 'cook' }); } }]; },
  mind: () => { const p = person('jiayi', { x: 4, kind: 'tech' }), q = person('yaw', { x: 8, kind: 'guard' }); return [stage({ mass: 5, eaten: 2, theme: 'lab', humans: [p, q] }), 40, (sim, t, emit) => { const at = (z) => Math.abs(t - z) < 0.025; if (at(6)) emit('thread_start', 4, 0, { id: 'jiayi' }); if (t >= 6 && t < 6.5) sim.creature.thread = { id: 'jiayi' }; if (at(6.55)) { sim.creature.thread = null; p.host = true; sim.control = { mode: 'host', id: 'jiayi', ids: ['jiayi'] }; sim.creature.mass--; sim.lost = sim.creature.lights.pop(); emit('thread_in', 4, 0, { id: 'jiayi' }); } if (p.host && Math.round(t * 20) % 10 === 0) emit('footstep', p.x, 1, { id: 'jiayi' }); if (at(16)) emit('bark', 8, 0, { id: 'yaw', text: 'Is it Tuesday? It feels like Tuesday.' }); if (at(22)) emit('door', 6, 0, { kind: 'clear', open: true }); if (at(30)) { p.host = false; sim.control = { mode: 'body', id: null, ids: [] }; sim.creature.lights.push(sim.lost); sim.creature.mass++; emit('thread_out', 4, 0, { id: 'jiayi' }); } }]; },
  voices: () => { const p = person('ewan', { x: 5 }); return [stage({ mass: 5, eaten: 9, theme: 'hold', engine: false, humans: [p] }), 30, (sim, t, emit) => { const at = (z) => Math.abs(t - z) < 0.025; if (at(3)) emit('say', 0, 0, { key: 'x', text: 'I hum, and the walls tell me things.' }); if (at(9)) emit('bark', 5, 0, { id: 'ewan', text: 'My knees say weather.' }); if (at(13)) emit('intercom', 0, 0, { text: 'Midnight, all decks. Watch change is done.' }); if (at(20)) emit('hum'); if (at(25)) emit('light_lose'); if (at(25)) sim.creature.lights.pop(); }]; },
  death: () => [stage({ mass: 2, eaten: 6, theme: 'bridge' }), 24, (sim, t, emit) => { const at = (z) => Math.abs(t - z) < 0.025; if (at(8)) { sim.creature.alive = false; sim.status = 'dead'; emit('death'); } if (at(9.7)) { sim.creature.alive = true; sim.status = 'play'; emit('respawn'); } }],
  loudest: () => [stage({ mass: 12, eaten: 12, theme: 'engine' }), 12, (sim, t, emit) => { const k = Math.round(t * 20); sim.creature.seen = 1; sim.alarm = true; if (k % 20 === 5) { emit('explode', 1, 0, { r: 4 }); emit('slam', 0, 0, { power: 1 }); emit('door_break', 1, 0, { kind: 'heavy' }); } if (k % 3 === 0) emit('shot', 2, 0, { kind: 'carbine' }); if (k % 9 === 0) { emit('scream', 1, 0, { id: 'none' }); emit('hurt', 0, 0, { amount: 1, kind: 'bullet' }); } }],
  title: () => [stage({ mass: 3 }), 60, (sim, t, emit) => { if (t === 0) emit('music', 0, 0, { cue: 'title' }); }],
  take: () => [stage({ mass: 8, eaten: 18, theme: 'moonpool', engine: false }), 50, (sim, t, emit) => { if (Math.abs(t - 3) < 0.025) emit('flag', 0, 0, { name: 'ending.take' }); }],
  release: () => [stage({ mass: 5, eaten: 5, theme: 'moonpool', engine: false }), 60, (sim, t, emit) => { if (Math.abs(t - 3) < 0.025) emit('flag', 0, 0, { name: 'ending.release' }); }],
  ...Object.fromEntries(['lab', 'quarters', 'engine', 'hold', 'weather', 'bridge', 'moonpool', 'trench'].map((t) => ['bed_' + t, () => [stage({ mass: 1, theme: t, engine: ['lab', 'quarters', 'engine'].includes(t) }), 45, () => {}, { volumes: { music: 0 } }]])),
};
// The real game, played badly by a machine for a minute.
function botScene(id) {
  const def = LEVELS.find((l) => l.id === id) || LEVELS[0], sim = createSim(def, { seed: 3 }), rng = makeRng(77); let inp = {}, n = 0;
  return [sim, 60, (s, t, emit, events) => { for (let i = 0; i < 3; i++) { if (n++ % 25 === 0) { const near = s.humans.filter((h) => h.alive && !h.gone).sort((a, b) => Math.hypot(a.x - s.creature.x, a.y - s.creature.y) - Math.hypot(b.x - s.creature.x, b.y - s.creature.y))[0], go = near && rng() < 0.6; inp = { mx: go ? Math.sign(near.x - s.creature.x) : rng.range(-1, 1), my: go ? Math.sign(near.y - 1 - s.creature.y) : rng.range(-1, 1), ax: go ? near.x : s.creature.x + rng.range(-6, 6), ay: go ? near.y - 1 : s.creature.y + rng.range(-4, 4), grab: rng() < 0.7, thread: rng() < 0.15, surge: rng() < 0.2, dim: rng() < 0.1, hum: rng() < 0.06, use: rng() < 0.2, fire: rng() < 0.3, release: rng() < 0.2 }; } s.step(inp); events.push(...s.events); } }];
}

window.bench = {
  effects: (f) => { const { rows, cells } = effects(f); window.cells = cells; return rows; },
  sheet: (from, to) => sheet(window.cells.slice(from, to)),
  cellNames: () => window.cells.map((c) => c[0]), cellWav: (i) => wav([window.cells[i][1]], window.cells[i][2]),
  async scene(full) { const only = full.startsWith('music:'), name = full.replace('music:', ''), [sim, sec, act, more] = name.startsWith('bot_') ? botScene(name.slice(4)) : SCENES[name](); const r = await scene(sim, sec, act, only ? { volumes: { effects: 0, voices: 0 } } : more); window.last = r; return r.info; },
  picture: () => sheet([[' ', mono(window.last.channels), RATE]], 1500, 420, 1), wav: () => wav(window.last.channels, RATE), names: () => Object.keys(SCENES),
  mb: () => made && [...made.values()].reduce((o, r) => { const k = r.key.split(/[-#]/)[0], n = r.channels.reduce((a, c) => a + c.length * 4, 0) / 1048576; o[k] = +((o[k] || 0) + n).toFixed(2); return o; }, {}),
  slice: (a, b) => sheet([[a + '-' + b, mono(window.last.channels).slice(a * RATE, b * RATE), RATE]], 1500, 420, 1),
  // Strongest partials at a moment: to check that a chord is what the score says it is.
  partials: (at, top = 14) => { const m = spectrum(mono(window.last.channels), Math.round(at * RATE), 32768), out = []; for (let k = 40; k < 1500; k++) if (m[k] > m[k - 1] && m[k] >= m[k + 1]) { const a = Math.log(m[k - 1] + 1e-12), b = Math.log(m[k]), c = Math.log(m[k + 1] + 1e-12), f = (k + 0.5 * (a - c) / (a - 2 * b + c)) * RATE / 32768; out.push([f, m[k]]); } return out.sort((p, q) => q[1] - p[1]).slice(0, top).map(([f, v]) => `${f.toFixed(1)}Hz ${(69 + 12 * Math.log2(f / 440)).toFixed(2)} ${(20 * Math.log10(v)).toFixed(0)}dB`); },
  // What the engine itself costs, played live with a worker.
  async live(seconds) { const audio = new AudioEngine(), sim = stage({ mass: 12, eaten: 12, theme: 'hold', engine: false }); let worst = 0, sum = 0, n = 0; audio.setLevel(sim); await audio.start(); const t0 = performance.now(); let ready = 0; while (performance.now() - t0 < seconds * 1000) { sim.t += 0.016; const a = performance.now(); audio.frame(sim, [{ type: 'grip', x: 0, y: 0 }], 0.016); const d = performance.now() - a; worst = Math.max(worst, d); sum += d; n++; if (!ready && audio.report().waiting === 0) ready = performance.now() - t0; await new Promise((ok) => setTimeout(ok, 12)); } const r = audio.report(); audio.setLevel(sim); audio.suspend(); audio.resume(); audio.dispose(); return { state: audio.ctx.state, avgMs: +(sum / n).toFixed(3), worstMs: +worst.toFixed(1), readyAfterMs: Math.round(ready), ...r, mb: +(r.bytes / 1048576).toFixed(1), worker: !!audio.bank.worker, errors: audio.errors }; },
};
window.ready = true;
