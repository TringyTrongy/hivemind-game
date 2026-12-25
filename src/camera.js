import { clamp } from './config.js';

const TILES_HIGH = 15, MIN_WIDE = 17;
const LOW_HIGH = 13, TALL_WIDE = 13; // phones: closer, or people are too small to touch

// How the picture is set up behind the title: closer, with the body beside the words. `x` and `y` are where it sits, 0..1.
export const pose = { zoom: 1, x: 0.5, y: 0.5 };
export const strike = (p = {}) => { lens.t = lens.k = lens.hold = 0; return Object.assign(pose, { zoom: 1, x: 0.5, y: 0.5 }, p); };

// A meal is shown from closer by: quickly in, held for a breath, slowly back.
const lens = { k: 0, hold: 0, t: 0 }, CLOSER = 0.22;
export function focus(sim, dt, on = true) {
  const eating = on && sim.creature.alive && !!sim.creature.eating && sim.control.mode === 'body';
  lens.hold = eating ? 0.4 : Math.max(0, lens.hold - dt); lens.k += ((lens.hold > 0 ? 1 : 0) - lens.k) * (1 - Math.exp(-dt * (lens.hold > 0 ? 8 : 3))); if (!on || lens.k < 0.001) lens.k = 0;
  lens.t += dt;
}

// Turns the sim's wish (where to look, how close) into the view everybody shares.
export function makeView(sim, w, h) {
  const cam = sim.camera, g = sim.grid, posed = pose.zoom !== 1, at = posed ? sim.creature : cam;
  const high = h < 480 ? LOW_HIGH : TILES_HIGH, wide = h > w ? TALL_WIDE : MIN_WIDE;
  const scale = Math.min(h / high, w / wide) * (posed ? pose.zoom * (1 - 0.12 * Math.exp(-lens.t / 2.2) + 0.025 * Math.sin(lens.t * 0.19)) : cam.zoom * (1 + CLOSER * lens.k)), hw = w / scale / 2, hh = h / scale / 2;
  // Behind the title the picture leans in, and then breathes.
  const px = posed ? pose.x + 0.012 * Math.sin(lens.t * 0.23) : pose.x, py = posed ? pose.y + 0.016 * Math.sin(lens.t * 0.31 + 1) : pose.y, cx = at.x + (0.5 - px) * 2 * hw, cy = at.y + (0.5 - py) * 2 * hh;
  const x = g.w > hw * 2 ? clamp(cx, hw, g.w - hw) : g.w / 2, y = g.h > hh * 2 ? clamp(cy, hh, g.h - hh) : g.h / 2;
  return {
    x, y, scale, w, h,
    toWorld: (px, py) => ({ x: x + (px - w / 2) / scale, y: y + (py - h / 2) / scale }),
    toScreen: (wx, wy) => ({ x: (wx - x) * scale + w / 2, y: (wy - y) * scale + h / 2 }),
  };
}
