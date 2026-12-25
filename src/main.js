import { DT } from './config.js';
import { createSim } from './sim/sim.js';
import { Renderer } from './render/renderer.js';
import { AudioEngine } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { Flow } from './ui/flow.js';
import { showError } from './ui/error.js';
import { Input } from './input.js';
import { LEVELS } from './levels/index.js';
import { makeView } from './camera.js';
import { loadSettings, saveSettings, loadProgress } from './save.js';

const canvas = document.getElementById('view');
const query = new URLSearchParams(location.search), manual = query.has('manual'); // manual: a tool steps the time

// The world holds its breath for a few frames when something lands.
const STOPS = { slam: (e) => (e.power > 0.35 ? 0.03 + e.power * 0.05 : 0), eat: () => 0.08, door_break: () => 0.07, explode: () => 0.09, light_lose: () => 0.07, thread_in: () => 0.05, death: () => 0.09 };

// Owns the loop and the current level. Everything else is told about frames and events.
const game = {
  sim: null, mode: 'play', manual, paused: true, slow: 1, stop: 0, events: [], levels: LEVELS, canvas, lastInput: null,
  settings: loadSettings(), progress: loadProgress(), renderer: null, audio: new AudioEngine(), input: null, ui: null, flow: null,
  load(id, profile = {}) {
    const found = LEVELS.find((l) => l.id === id) || LEVELS[0], def = profile.assist?.moreLights ? withMoreLights(found) : found;
    this.sim = createSim(def, { profile });
    this.events.push(...this.sim.events);
    this.renderer.setLevel(this.sim); this.audio.setLevel(this.sim);
  },
  play() { this.paused = false; },
  pause() { this.paused = true; },
  hitStop(seconds) { this.stop = Math.max(this.stop, seconds); },
  // Browsers allow sound only after the first press.
  wake() { if (!this.awake) { this.awake = true; Promise.resolve(this.audio.start()).then(() => this.applySettings(), (e) => console.warn('no sound:', e.message)); } },
  applySettings() {
    const s = this.settings, r = this.renderer;
    for (const [kind, v] of Object.entries(s.volume)) this.audio.setVolume(kind, v);
    if (r.opts) { r.opts.shake = s.shake; r.opts.flash = s.flashes; }
    if (!manual && s.quality !== this.quality) { this.quality = s.quality; if (s.quality !== 'auto') r.setQuality(s.quality); else if (r.auto) r.auto.on = true; }
    if (this.sim && this.mode === 'play') Object.assign(this.sim.assist, s.assist);
    document.documentElement.classList.toggle('contrast', s.contrast);
    this.ui?.measure(); saveSettings(s);
  },
};

// Assist: start and heal to a bigger body. Up to 4 it stays small enough for pipes.
function withMoreLights(def) {
  const more = (n = 3) => (n < 4 ? n + 1 : n + 2);
  return { ...def, startMass: more(def.startMass), floorMass: more(def.floorMass) };
}

// Behind the title nobody is steering: it drifts and looks around.
function dream(sim) {
  const t = sim.t, cr = sim.creature;
  return { mx: Math.sin(t * 0.31) * 0.16, my: Math.cos(t * 0.23) * 0.12, ax: cr.x + Math.cos(t * 0.2) * 3, ay: cr.y + Math.sin(t * 0.27) * 2 };
}

let last = performance.now(), left = 0, failures = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now;
  try { advance(dt); failures = 0; } catch (e) { console.error(e); if (++failures === 20) { game.paused = true; showError(e); } }
}

function advance(dt) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  game.input.poll(dt);
  const sim = game.sim, view = makeView(sim, w, h), input = game.lastInput = game.mode === 'title' ? dream(sim) : game.input.sample(view, sim);
  if (!game.paused) {
    game.stop = Math.max(0, game.stop - dt);
    left += game.stop > 0 ? 0 : dt * game.slow;
    if (left >= DT) game.input.consumed();
    while (left >= DT) { sim.step(input); game.events.push(...sim.events); left -= DT; }
  }
  const events = game.events; game.events = [];
  if (!manual) for (const e of events) if (STOPS[e.type]) game.hitStop(STOPS[e.type](e));
  game.renderer.frame(sim, events, dt, makeView(sim, w, h));
  game.audio.frame(sim, events, dt);
  game.ui.frame(sim, events, dt);
  if (!manual) game.flow.frame(events);
}

function start() {
  game.renderer = new Renderer(canvas);
  game.input = new Input(canvas, game.settings);
  game.flow = new Flow(game);
  const wanted = LEVELS.find((l) => l.id === query.get('level'));
  game.load(wanted?.id || LEVELS[0].id);
  new UI(document.getElementById('ui'), game); // registers itself as game.ui
  game.advance = advance; // used by the tools
  window.game = game;
  addEventListener('resize', () => game.renderer.resize()); game.renderer.resize();
  game.applySettings();
  if (manual) return;
  game.events.length = 0;
  if (wanted) game.flow.begin(wanted, {}, null); else game.flow.title();
  requestAnimationFrame(frame);
}
try { start(); } catch (e) { console.error(e); showError(e); }
