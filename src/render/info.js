import * as THREE from '../../vendor/three.module.min.js';
import { BACK, TILE } from '../config.js';

export const RES = 4; // texels per tile
const FAR = 1e4, NEST_FAR = 99;

// Squared distance transform of one line (Felzenszwalb and Huttenlocher).
function line(f, n, stride, start, v, z, d) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    const fq = f[start + q * stride] + q * q; let s;
    do { const p = v[k]; s = (fq - (f[start + p * stride] + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1);
    v[++k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + f[start + p * stride]; }
  for (let q = 0; q < n; q++) f[start + q * stride] = d[q];
}
function distance(inside, w, h) {
  const f = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n + 1), z = new Float32Array(n + 2), d = new Float32Array(n);
  for (let i = 0; i < f.length; i++) f[i] = inside[i] ? 0 : FAR;
  for (let x = 0; x < w; x++) line(f, h, w, x, v, z, d);
  for (let y = 0; y < h; y++) line(f, w, 1, y * w, v, z, d);
  return f;
}

// Walking distance from the nests through open cells, then a little way into the walls.
function nestDistance(sim, solid, w, h) {
  const g = new Float32Array(w * h).fill(NEST_FAR);
  if (!sim.nests.length) return g;
  for (const n of sim.nests) { const x = Math.floor(n.x * RES), y = Math.floor(n.y * RES); if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = 0; }
  const a = 1 / RES, b = Math.SQRT2 / RES;
  const sweep = (from, to, step, side, wallStep) => {
    for (let y = side > 0 ? 1 : h - 2; y > 0 && y < h - 1; y += side) for (let x = step > 0 ? 1 : w - 2; x > 0 && x < w - 1; x += step) {
      const i = y * w + x, inWall = solid[i]; if (inWall !== wallStep) continue;
      const k = inWall ? 1.7 : 1; let m = g[i];
      const t = (j, c) => { if ((inWall || !solid[j]) && g[j] + c * k < m) m = g[j] + c * k; };
      t(i - step, a); t(i - side * w, a); t(i - side * w - step, b); t(i - side * w + step, b);
      g[i] = m;
    }
  };
  for (let pass = 0; pass < 5; pass++) for (const [s, t] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) sweep(g, g, s, t, 0);
  for (const [s, t] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) sweep(g, g, s, t, 1);
  return g;
}

// Which open-sky cells the rain falls through.
export function rainCells(grid) {
  const out = new Uint8Array(grid.w * grid.h);
  for (let c = 0; c < grid.w; c++) {
    let r = 0; while (r < 3 && grid.solid(c, r)) r++; // the frame of the map is not a roof
    for (; r < grid.h && !grid.solid(c, r) && grid.backAt(c, r) === BACK.SKY; r++) { out[r * grid.w + c] = 1; if (grid.at(c, r) === TILE.PLATFORM) break; }
  }
  return out;
}

// The level as a small half-float texture: distance to walls, distance to nests, sky, rain. See INFO_GLSL.
export function buildInfo(sim) {
  const { grid } = sim, w = grid.w * RES, h = grid.h * RES, solid = new Uint8Array(w * h), open = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = grid.solid(x >> 2, y >> 2) ? 1 : 0; solid[y * w + x] = s; open[y * w + x] = 1 - s; }
  const toSolid = distance(solid, w, h), toOpen = distance(open, w, h), nest = nestDistance(sim, solid, w, h), rain = rainCells(grid);
  const data = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat;
  const one = half(1), nestHalf = half(NEST_FAR);
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = (i / w) | 0, cell = (y >> 2) * grid.w + (x >> 2);
    // Distances run between texel centres; half a texel puts the zero exactly on the tile border.
    data[i * 4] = half(solid[i] ? -Math.min(12, (Math.sqrt(toOpen[i]) - 0.5) / RES) : Math.min(12, (Math.sqrt(toSolid[i]) - 0.5) / RES));
    data[i * 4 + 1] = nest[i] >= NEST_FAR ? nestHalf : half(nest[i]); data[i * 4 + 2] = grid.back[cell] === BACK.SKY ? one : 0; data[i * 4 + 3] = rain[cell] ? one : 0;
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
