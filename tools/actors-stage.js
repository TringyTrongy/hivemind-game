// Plays the little scenes of tools/actors-scenes.js, for looking closely at the creature and the crew.

import { makeView } from '../src/camera.js';
import { SCENES } from './actors-scenes.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('view');
// --snap plays an older copy of the sim, for days when it is being rebuilt.
const { createSim } = await import(q.has('snap') ? '../shots/simsnap/sim/sim.js' : '../src/sim/sim.js');
const { Renderer } = await import(q.has('real') ? '../src/render/renderer.js' : './actors-light.js');
const renderer = new Renderer(canvas); renderer.resize?.();
for (let i = 0; i < 100 && !renderer.actors; i++) await new Promise((ok) => setTimeout(ok, 50)); // the real one loads them late
const DT = 1 / 60;
let sim, scene, t, acc;
window.start = (name) => {
  scene = SCENES[name]; if (!scene) throw new Error('no scene ' + name);
  sim = window.sim = createSim({ id: 'stage', theme: scene.theme || 'lab', unlock: ['reach', 'hum', 'thread', 'surge', 'dim', 'chorus'], ...scene.level }, { seed: scene.seed || 7 });
  scene.setup?.(sim); renderer.setLevel(sim); t = 0; acc = 0; return scene.at;
};
window.advance = (to) => {
  const quiet = scene.quiet ?? 0.5;
  let events = [];
  while (t < to - 1e-6) {
    const cr = sim.creature;
    sim.step({ mx: 0, my: 0, ax: cr.x + 3, ay: cr.y, ...(scene.input ? scene.input(t, sim) : {}) });
    scene.tick?.(sim, t); events.push(...sim.events); t += DT; acc++;
    if (scene.look) Object.assign(sim.camera, scene.look(sim, t)); else sim.camera.zoom = scene.zoom || 1;
    // Drawing is slow without a GPU: until the last half second only every fourth frame is passed on, and none of it is drawn.
    const near = to - t < quiet;
    if (acc % 2) continue;
    const view = makeView(sim, innerWidth, innerHeight);
    if (renderer.light?.frameLights) renderer.light.frameLights.length = 0;
    if (renderer.post) renderer.post.fade = 0; // no slow fade-in for still pictures
    if (near && to - t < DT * 2.5) renderer.frame(sim, events, DT * 2, view); else (renderer.actors || renderer).frame(sim, events, DT * 2, view);
    events = [];
  }
  return { calls: renderer.calls, tris: renderer.tris };
};
window.ready = true;
