import { DT } from './config.js';
import { createSim } from './sim/sim.js';
import { Renderer } from './render/renderer.js';
import { AudioEngine } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { Input } from './input.js';
import { LEVELS } from './levels/index.js';
import { makeView } from './camera.js';

const canvas = document.getElementById('view');
const query = new URLSearchParams(location.search);

// Owns the loop and the current level. Everything else is told about frames and events.
const game = {
  sim: null, paused: true, slow: 1, stop: 0, events: [], levels: LEVELS,
  renderer: new Renderer(canvas), audio: new AudioEngine(), input: null, ui: null,
  load(id, profile) {
    const def = LEVELS.find((l) => l.id === id) || LEVELS[0];
    this.sim = createSim(def, { profile });
    this.events.push(...this.sim.events);
    this.renderer.setLevel(this.sim); this.audio.setLevel(this.sim);
  },
  play() { this.paused = false; },
  pause() { this.paused = true; },
  hitStop(seconds) { this.stop = Math.max(this.stop, seconds); },
};
game.input = new Input(canvas);
game.load(query.get('level') || LEVELS[0].id);
game.ui = new UI(document.getElementById('ui'), game);
window.game = game;

let last = performance.now(), left = 0;
function resize() { game.renderer.resize(); }
addEventListener('resize', resize); resize();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  advance(dt);
}

function advance(dt) {
  const sim = game.sim, w = canvas.clientWidth, h = canvas.clientHeight;
  const view = makeView(sim, w, h), input = game.input.sample(view, sim);
  if (!game.paused) {
    game.stop = Math.max(0, game.stop - dt);
    left += game.stop > 0 ? 0 : dt * game.slow;
    while (left >= DT) { sim.step(input); game.events.push(...sim.events); left -= DT; }
  }
  const events = game.events; game.events = [];
  game.renderer.frame(sim, events, dt, makeView(sim, w, h));
  game.audio.frame(sim, events, dt);
  game.ui.frame(sim, events, dt);
}
game.advance = advance; // used by the screenshot tool
if (!query.has('manual')) requestAnimationFrame(frame);
