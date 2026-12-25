import { clamp } from './config.js';

const TILES_HIGH = 15, MIN_WIDE = 17;
const LOW_HIGH = 13, TALL_WIDE = 13; // phones: closer, or people are too small to touch

// How the picture is set up behind the title: closer, with the body beside the words. `x` and `y` are where it sits, 0..1.
export const pose = { zoom: 1, x: 0.5, y: 0.5 };
export const strike = (p = {}) => Object.assign(pose, { zoom: 1, x: 0.5, y: 0.5 }, p);

// Turns the sim's wish (where to look, how close) into the view everybody shares.
export function makeView(sim, w, h) {
  const cam = sim.camera, g = sim.grid, posed = pose.zoom !== 1, at = posed ? sim.creature : cam;
  const high = h < 480 ? LOW_HIGH : TILES_HIGH, wide = h > w ? TALL_WIDE : MIN_WIDE;
  const scale = Math.min(h / high, w / wide) * (posed ? pose.zoom : cam.zoom), hw = w / scale / 2, hh = h / scale / 2;
  const cx = at.x + (0.5 - pose.x) * 2 * hw, cy = at.y + (0.5 - pose.y) * 2 * hh;
  const x = g.w > hw * 2 ? clamp(cx, hw, g.w - hw) : g.w / 2, y = g.h > hh * 2 ? clamp(cy, hh, g.h - hh) : g.h / 2;
  return {
    x, y, scale, w, h,
    toWorld: (px, py) => ({ x: x + (px - w / 2) / scale, y: y + (py - h / 2) / scale }),
    toScreen: (wx, wy) => ({ x: (wx - x) * scale + w / 2, y: (wy - y) * scale + h / 2 }),
  };
}
