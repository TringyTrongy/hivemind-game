import { clamp } from './config.js';

const TILES_HIGH = 15, MIN_WIDE = 17;

// Turns the sim's wish (where to look, how close) into the view everybody shares.
export function makeView(sim, w, h) {
  const cam = sim.camera, g = sim.grid;
  const scale = Math.min(h / TILES_HIGH, w / MIN_WIDE) * cam.zoom, hw = w / scale / 2, hh = h / scale / 2;
  const x = g.w > hw * 2 ? clamp(cam.x, hw, g.w - hw) : g.w / 2, y = g.h > hh * 2 ? clamp(cam.y, hh, g.h - hh) : g.h / 2;
  return {
    x, y, scale, w, h,
    toWorld: (px, py) => ({ x: x + (px - w / 2) / scale, y: y + (py - h / 2) / scale }),
    toScreen: (wx, wy) => ({ x: (wx - x) * scale + w / 2, y: (wy - y) * scale + h / 2 }),
  };
}
