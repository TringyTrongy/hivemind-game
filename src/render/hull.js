import * as THREE from '../../vendor/three.module.min.js';
import { BACK, TILE } from '../config.js';
import { S } from './kit.js';

export const DEPTH = { ROOM: -2.6, DUCT: -0.9, CUT: 0.9 };
const DARK = [0.04, 0.042, 0.045];

const isRoom = (g, c, r) => !g.solid(c, r) && g.at(c, r) !== TILE.NARROW && (g.backAt(c, r) === BACK.ROOM || g.backAt(c, r) === BACK.GRATING);
const depthAt = (g, c, r) => (g.backAt(c, r) === BACK.DUCT ? DEPTH.DUCT : DEPTH.ROOM);

// Height of the nearest floor below and ceiling above every open cell. Holes in a floor borrow the floor beside them, so wall bands run on.
function heights(g) {
  // A short beam or box hanging in a room is neither its floor nor its ceiling.
  const small = new Uint8Array(g.w * g.h); runs(g.w, g.h, (c, r) => g.solid(c, r), (a, b, r) => { if (b - a < 4 && a > 0 && b < g.w && !g.solid(a, r + 1) && !g.solid(a, r - 1)) small.fill(1, r * g.w + a, r * g.w + b); });
  const stop = (c, r) => g.solid(c, r) && !small[r * g.w + c];
  const { w, h } = g, down = new Float32Array(w * h), up = new Float32Array(w * h);
  for (let c = 0; c < w; c++) { let n = 0; for (let r = h - 1; r >= 0; r--) { n = stop(c, r) ? 0 : n + 1; down[r * w + c] = n; } n = 0; for (let r = 0; r < h; r++) { n = stop(c, r) ? 0 : n + 1; up[r * w + c] = n; } }
  const evened = down.slice();
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const own = down[r * w + c]; if (!own) continue;
    const side = (s) => { for (let i = 1; i < 9; i++) { const q = c + s * i; if (g.solid(q, r)) return Infinity; if (down[r * w + q] < own) return down[r * w + q]; } return Infinity; };
    evened[r * w + c] = Math.min(own, Math.max(side(-1), side(1)));
  }
  return { down, up, evened };
}

// Back walls and cut faces as flat quads, split in chunks so that only what is near gets drawn.
class Flat {
  constructor() { this.map = new Map(); }
  add(x, y, w, h, z, room) {
    const key = Math.floor(x / 24) + ',' + Math.floor(y / 24); let b = this.map.get(key); if (!b) this.map.set(key, (b = { p: [], a: [], i: [] }));
    const n = b.p.length / 3; b.p.push(x, -y, z, x + w, -y, z, x + w, -y - h, z, x, -y - h, z); b.i.push(n, n + 2, n + 1, n, n + 3, n + 2);
    if (room) b.a.push(room[0] + h, room[1], room[2], room[0] + h, room[1], room[2], room[0], room[1] + h, room[2], room[0], room[1] + h, room[2]);
  }
  meshes(material) {
    return [...this.map.values()].map((b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); if (b.a.length) g.setAttribute('aRoom', new THREE.Float32BufferAttribute(b.a, 3)); g.setIndex(b.i); g.computeBoundingSphere(); return new THREE.Mesh(g, material); });
  }
}

// Runs of neighbouring cells in a row (or column) for which `test` holds, as [start, end, fixed].
function runs(n, m, test, fn) { for (let j = 0; j < m; j++) { let from = -1; for (let i = 0; i <= n; i++) { const on = i < n && test(i, j); if (on && from < 0) from = i; if (!on && from >= 0) { fn(from, i, j); from = -1; } } } }

export function buildHull(sim, theme, kit, rng) {
  const g = sim.grid, H = heights(g), walls = new Flat(), cuts = new Flat(), wetFloors = []; let girders = [];
  const rock = !!theme.rock;
  // Back walls, cell by cell; cut faces, row by row.
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    const b = g.backAt(c, r); if (g.solid(c, r) || b === BACK.SKY || g.at(c, r) === TILE.NARROW) continue;
    walls.add(c, r, 1, 1, b === BACK.GRATING ? -1.6 : depthAt(g, c, r), [H.evened[r * g.w + c] - 1, H.up[r * g.w + c] - 1, b === BACK.DUCT ? 1 : b === BACK.GRATING ? 2 : 0]);
  }
  const PAD = 14, solid = (c, r) => g.solid(c, r);
  runs(g.w + PAD * 2, g.h + PAD * 2, (i, j) => solid(i - PAD, j - PAD), (a, b, j) => { for (let x = a; x < b; x += 12) cuts.add(x - PAD, j - PAD, Math.min(12, b - x), 1, DEPTH.CUT); });
  sides(g, theme, kit, wetFloors, rock);
  if (!rock) { frames(g, theme, kit, H); pipeRuns(g, theme, kit, rng); if (theme.beam) girders = tall(sim, theme, kit, H); }
  platforms(g, theme, kit); ladders(g, theme, kit); narrow(g, theme, kit, cuts);
  return { walls, cuts, wetFloors, girders };
}

// Floors, ceilings and side walls: the faces of solid tiles that look into a room, from the back wall to the cut.
function sides(g, theme, kit, wetFloors, rock) {
  const F = { tread: S.TREAD, wood: S.WOOD, smooth: S.PAINT, rock: S.ROCK }[theme.floorKind] ?? S.TREAD, W = (r) => (rock || r > (theme.seabed || 1e4) ? S.ROCK : S.PAINT);
  const open = (c, r) => !g.solid(c, r) && g.at(c, r) !== TILE.NARROW, zb = (c, r) => (g.backAt(c, r) === BACK.DUCT ? 1 : 0), steps = (a, b, fn) => { for (let x = a; x < b; x += 8) fn(x, Math.min(b, x + 8)); };
  for (const duct of [0, 1]) {
    const back = duct ? DEPTH.DUCT : DEPTH.ROOM, d = DEPTH.CUT - back, tin = [0.15, 0.16, 0.16];
    const near = (c, r) => open(c, r) && zb(c, r) === duct;
    runs(g.w, g.h, (c, r) => near(c, r) && g.solid(c, r + 1), (a, b, r) => steps(a, b, (x, X) => { kit.use(x, r).paint(duct ? tin : theme.floor, duct ? S.STEEL : W(r) === S.ROCK ? S.ROCK : F, duct ? 0.4 : 0.55, 0, 0.3).face([[x, r + 1, back], [X, r + 1, back], [X, r + 1, DEPTH.CUT], [x, r + 1, DEPTH.CUT]], [0, -1, 0], X - x + 9, d, [4.5, 0, 4.5 + X - x, 0, 4.5 + X - x, d, 4.5, d]); if (!duct) wetFloors.push([x, X, r + 1]); }));
    runs(g.w, g.h, (c, r) => near(c, r) && g.solid(c, r - 1), (a, b, r) => steps(a, b, (x, X) => kit.use(x, r).paint(duct ? tin : theme.side.map((v) => v * 0.7), duct ? S.STEEL : W(r), 0.3, 0, 0.7).face([[x, r, back], [X, r, back], [X, r, DEPTH.CUT], [x, r, DEPTH.CUT]], [0, 1, 0], X - x + 9, d, [4.5, 0, 4.5 + X - x, 0, 4.5 + X - x, d, 4.5, d])));
    for (const s of [-1, 1]) runs(g.h, g.w, (r, c) => near(c, r) && g.solid(c + s, r), (a, b, c) => { const x = s > 0 ? c + 1 : c; kit.use(c, a).paint(duct ? tin : theme.side, duct ? S.STEEL : W(a), 0.4, 0, 0.1).face([[x, a, back], [x, a, DEPTH.CUT], [x, b, DEPTH.CUT], [x, b, back]], [-s, 0, 0], d, b - a + 9, [0, 4.5, d, 4.5, d, 4.5 + b - a, 0, 4.5 + b - a]); });
  }
  // Where a shallow duct meets a deep room, close the step with its sheet-metal edge and a collar.
  const collar = (c, r, x, y, w, h, n) => { kit.use(c, r).paint([0.2, 0.21, 0.2], S.STEEL, 0.5).face(n[0] ? [[x, y, DEPTH.ROOM], [x, y, DEPTH.DUCT], [x, y + 1, DEPTH.DUCT], [x, y + 1, DEPTH.ROOM]] : [[x, y, DEPTH.ROOM], [x + 1, y, DEPTH.ROOM], [x + 1, y, DEPTH.DUCT], [x, y, DEPTH.DUCT]], n, 9, 9); kit.paint(theme.trim, S.PAINT, 0.4).box(w ? x : x - 0.05, h ? y : y - 0.05, w || 0.1, h || 0.1, DEPTH.DUCT - 0.12, DEPTH.DUCT + 0.05); };
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    if (!open(c, r) || !zb(c, r)) continue;
    if (isRoom(g, c + 1, r)) collar(c, r, c + 1, r, 0, 1, [1, 0, 0]);
    if (isRoom(g, c - 1, r)) collar(c, r, c, r, 0, 1, [-1, 0, 0]);
    if (isRoom(g, c, r + 1)) collar(c, r, c, r + 1, 1, 0, [0, 1, 0]);
    if (isRoom(g, c, r - 1)) collar(c, r, c, r, 1, 0, [0, -1, 0]);
  }
  // The torn-off end of a back wall where the room opens to the sky.
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    if (!isRoom(g, c, r)) continue;
    const sky = (a, b) => !g.solid(a, b) && g.backAt(a, b) === BACK.SKY && a >= 0 && b >= 0 && a < g.w && b < g.h;
    kit.use(c, r).paint(theme.trim, S.PAINT, 0.4);
    if (sky(c + 1, r)) kit.box(c + 0.92, r, 0.12, 1, -2.9, -2.45); if (sky(c - 1, r)) kit.box(c - 0.04, r, 0.12, 1, -2.9, -2.45);
    if (sky(c, r - 1)) kit.box(c, r - 0.04, 1, 0.14, -2.9, -2.4);
  }
}

// The ship's ribs: I-beams up the back wall with knees at both ends, and a deck beam across the ceiling.
function frames(g, theme, kit, H) {
  if (!theme.ribEvery) return;
  for (let c = theme.ribEvery; c < g.w; c += theme.ribEvery) runs(g.h, 1, (r) => isRoom(g, c, r) && isRoom(g, c - 1, r) && g.backAt(c, r) !== BACK.GRATING, (a, b) => {
    if (b - a < 2) return;
    const top = g.solid(c, a - 1) && g.solid(c - 1, a - 1), bottom = g.solid(c, b) && g.solid(c - 1, b);
    kit.use(c, a).paint(theme.rib, S.PAINT, 0.4, 0, (c * 0.37) % 1).box(c - 0.04, a, 0.08, b - a, -2.6, -2.38, 'tb').box(c - 0.15, a, 0.3, b - a, -2.38, -2.32, 'tb');
    if (bottom) for (const s of [-1, 1]) kit.slab([[c + s * 0.04, b - 0.42], [c + s * 0.42, b], [c + s * 0.04, b]], -2.6, -2.36);
    if (top) { for (const s of [-1, 1]) kit.slab([[c + s * 0.04, a + 0.5], [c + s * 0.5, a], [c + s * 0.04, a]], -2.6, -2.36); if (theme.beam) { kit.paint(theme.rib.map((v) => v * 0.8), S.PAINT, 0.35, 0, (c * 0.7) % 1).box(c - 0.04, a, 0.08, 0.2, -2.4, 0.88, 't').box(c - 0.13, a + 0.2, 0.26, 0.045, -2.4, 0.88); } }
  });
}

// Tall rooms would be a sheet of bare wall. Girders run across them storey by storey, and trunks and pipes climb them where nothing else hangs.
function tall(sim, theme, kit, H) {
  const g = sim.grid, room = (c, r) => !g.solid(c, r) && g.backAt(c, r) === BACK.ROOM && g.at(c, r) !== TILE.NARROW, high = (c, r) => room(c, r) && H.down[r * g.w + c] + H.up[r * g.w + c] > 8, iron = theme.rib.map((v) => v * 0.62), girders = [];
  const taken = [...sim.deco, ...sim.devices, ...sim.nests].map((o) => [o.x - (o.w || 1) / 2 - 0.4, o.x + (o.w || 1) / 2 + 0.4, (o.bottom ?? o.y + 1) - (o.h || 2) - 0.6, (o.bottom ?? o.y + 1) + 0.3]), free = (x, X, y, Y) => !taken.some(([a, b, c, d]) => X > a && x < b && Y > c && y < d);
  runs(g.w, g.h, (c, r) => high(c, r) && H.evened[r * g.w + c] % 4 === 0 && H.up[r * g.w + c] > 2 && free(c + 0.35, c + 0.65, r, r + 0.35), (a, b, r) => {
    if (b - a < 6) return; girders.push([a, b, r - 0.05, r + 0.4]);
    for (let x = a; x < b; x += 8) { const w = Math.min(8, b - x); kit.use(x, r).paint(iron, S.PAINT, 0.4, 0, (r * 0.31) % 1).box(x, r - 0.02, w, 0.05, -2.6, -2.16, 'lr').box(x, r + 0.03, w, 0.26, -2.6, -2.36, 'lr').box(x, r + 0.29, w, 0.05, -2.6, -2.16, 'lr'); }
    for (let x = a + 0.5; x < b; x += 1) kit.use(x, r).box(x - 0.02, r + 0.03, 0.04, 0.26, -2.36, -2.2);
  });
  for (let c = 2; c < g.w - 2; c++) runs(g.h, 1, (r) => high(c, r) && high(c + 1, r), (a, b) => {
    const pick = Math.abs(Math.sin(c * 12.9898 + a * 4.1) * 43758.5) % 1; if (b - a < 8 || pick > 0.24 || c % Math.max(1, theme.ribEvery) === 0 || (c + 1) % Math.max(1, theme.ribEvery) === 0) return;
    const top = g.solid(c, a - 1) ? a : a + 1, X = c + 1;
    if (pick < 0.12) { // a sheet-metal trunk with flanges and a grille at head height
      if (!free(c + 0.5, c + 1.5, top, b)) return; const y1 = b - 2.6; kit.use(c, a).paint([0.2, 0.21, 0.2], S.STEEL, 0.45, 0, pick * 8).box(X - 0.42, top, 0.84, y1 - top, -2.58, -2.02); kit.paint(iron, S.PAINT, 0.4); for (let y = top + 1; y < y1; y += 2) kit.box(X - 0.47, y, 0.94, 0.07, -2.58, -1.97);
      kit.paint([0.02, 0.02, 0.02], S.RUBBER); for (let i = 0; i < 5; i++) kit.box(X - 0.3, y1 - 0.62 + i * 0.1, 0.6, 0.05, -2.02, -2.01);
    } else { // pipes of two sizes, clamped to the plate
      if (!free(c + 0.4, c + 1.6, top, b)) return; const col = theme.pipes[Math.floor(pick * 90) % theme.pipes.length]; kit.use(c, a).paint(col, S.PAINT, 0.5, 0, pick * 5).cyl(X - 0.18, top, -2.36, 0.15, b - top, 'y', 0.15, 10, false).cyl(X + 0.2, top, -2.4, 0.08, b - top, 'y', 0.08, 8, false); kit.paint(DARK, S.STEEL, 0.4); for (let y = top + 1.3; y < b - 0.5; y += 2.6) kit.box(X - 0.4, y, 0.76, 0.09, -2.58, -2.16);
    }
  });
  return girders;
}

// Pipes and cable trays under every longer ceiling.
function pipeRuns(g, theme, kit, rng) {
  if (!theme.pipes.length) return;
  runs(g.w, g.h, (c, r) => isRoom(g, c, r) && isRoom(g, c, r + 1) && g.solid(c, r - 1), (a, b, r) => {
    if (b - a < 4) return;
    let y = r + 0.3; const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const rad = 0.055 + rng() * 0.1, z = -2.3 + i * 0.12, x0 = a + (g.solid(a - 1, r) ? 0 : 0.4 + rng() * 0.5), x1 = b - (g.solid(b, r) ? 0 : 0.4 + rng() * 0.5);
      const c = theme.pipes[i % theme.pipes.length]; y += rad;
      for (let x = x0; x < x1; x += 12) kit.use(x, r).paint(c, S.PAINT, 0.55, 0, rng()).cyl(x, y, z, rad, Math.min(12, x1 - x), 'x', rad, 10, x === x0);
      for (let x = Math.ceil(x0 / 2) * 2 + 0.5; x < x1 - 0.3; x += 2) { kit.use(x, r).cyl(x, y, z, rad * 1.35, 0.09, 'x', rad * 1.35, 10); kit.paint(DARK, S.STEEL, 0.4).box(x + 0.6, r, 0.05, y - r + rad + 0.02, z - 0.02, z + rad + 0.03).paint(c, S.PAINT, 0.55, 0, 0.3); }
      if (rng() < 0.4 && x1 - x0 > 5) { const x = x0 + 1 + rng() * (x1 - x0 - 2), drop = 0.8 + rng() * 1.2; kit.use(x, r).paint(c, S.PAINT, 0.55).pipe([[x, y, z], [x, y + drop, z], [x, y + drop, -2.62]], rad * 0.75); }
      y += rad + 0.09;
    }
    if (b - a >= 6 && rng() < 0.7) {
      const z = -1.75, Y = r + 0.32; kit.use(a, r);
      for (let x = a; x < b; x += 12) { const X = Math.min(b, x + 12); kit.use(x, r).paint([0.2, 0.21, 0.2], S.STEEL, 0.5).box(x, Y, X - x, 0.03, z, z + 0.4).box(x, Y - 0.08, X - x, 0.08, z + 0.38, z + 0.41); [[0.02, 0.02, 0.022], [0.16, 0.035, 0.02], [0.03, 0.06, 0.1]].forEach((q, i) => kit.paint(q, S.RUBBER).cyl(x, Y - 0.05 - (i % 2) * 0.03, z + 0.08 + i * 0.11, 0.045, X - x, 'x', 0.045, 6, false)); }
      for (let x = a + 1.3; x < b - 0.2; x += 2.6) kit.use(x, r).paint(DARK, S.STEEL, 0.4).box(x, r, 0.035, 0.34, z + 0.4, z + 0.43).box(x, r, 0.035, 0.34, z - 0.02, z + 0.01);
    }
  });
}

// Catwalks: tread plate on a channel, posts and a rail at the back, knees below.
function platforms(g, theme, kit) {
  const walk = (c, r) => g.at(c, r) === TILE.PLATFORM || g.at(c, r) === TILE.LADDER_TOP;
  runs(g.w, g.h, walk, (a, b, r) => {
    const sky = g.backAt(a, r) === BACK.SKY, back = sky ? -1.6 : -2.55, l = g.solid(a - 1, r), e = g.solid(b, r);
    for (let x = a; x < b; x += 8) { const w = Math.min(8, b - x); kit.use(x, r).paint([0.24, 0.24, 0.22], S.TREAD, 0.5, 0, 0.2).box(x, r, w, 0.07, back, 0.72, 'lr'); kit.paint(theme.trim, S.PAINT, 0.4, 0, 0.8).box(x, r - 0.01, w, 0.2, 0.7, 0.78, 'lr'); }
    kit.use(a, r).paint(theme.trim, S.PAINT, 0.4).box(a, r, 0.06, 0.19, back, 0.74).box(b - 0.06, r, 0.06, 0.19, back, 0.74);
    kit.paint(DARK, S.STEEL, 0.5); for (let x = a + 1; x < b; x += 2) kit.use(x, r).box(x - 0.04, r + 0.07, 0.08, 0.1, back, 0.7);
    if (!sky && !g.solid(a, r - 1)) { kit.paint(theme.trim, S.PAINT, 0.45); const z = -2.15, n = Math.max(1, Math.round((b - a) / 1.6)); for (let i = 0; i <= n; i++) { const x = Math.min(b - 0.06, Math.max(a + 0.06, a + (i / n) * (b - a))); kit.use(x, r).rod([x, r, z], [x, r - 1.02, z], 0.028, 6); } for (const [y, q] of [[1.02, 0.032], [0.55, 0.018]]) kit.rod([a, r - y, z], [b, r - y, z], q, 6); }
    for (const [x, s, wall] of [[a, 1, l], [b, -1, e]]) if (wall) kit.use(x, r).paint(DARK, S.PAINT, 0.4).slab([[x, r + 0.07], [x + s * 0.7, r + 0.07], [x, r + 0.75]], 0.2, 0.3).slab([[x, r + 0.07], [x + s * 0.7, r + 0.07], [x, r + 0.75]], -1.6, -1.5);
  });
}

function ladders(g, theme, kit) {
  runs(g.h, g.w, (r, c) => g.ladder(c, r), (a, b, c) => {
    const sky = g.backAt(c, a) === BACK.SKY, z = sky ? -0.9 : -1.15, top = g.at(c, a) === TILE.LADDER_TOP ? a - 0.95 : a;
    kit.use(c, a).paint(theme.trim, S.PAINT, 0.45, 0, 0.4); for (const x of [0.2, 0.74]) kit.box(c + x, top, 0.065, b - top, z - 0.05, z + 0.05);
    kit.paint([0.33, 0.33, 0.3], S.STEEL, 0.7); for (let y = top + 0.18; y < b; y += 0.3) kit.rod([c + 0.24, y, z], [c + 0.77, y, z], 0.024, 6);
    kit.paint(DARK, S.STEEL); for (let y = a + 0.7; y < b && !sky; y += 2.4) for (const x of [0.22, 0.76]) kit.box(c + x, y, 0.035, 0.05, -2.6, z);
  });
}

// Pipes only something small could enter: a round bore cut in half, with a bright collar at each mouth.
function narrow(g, theme, kit, cuts) {
  const is = (c, r) => g.at(c, r) === TILE.NARROW, gap = 0.13, R = 0.5 - gap, seg = 9;
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    if (!is(c, r)) continue;
    const up = is(c, r - 1) || !g.solid(c, r - 1), down = is(c, r + 1) || !g.solid(c, r + 1), left = is(c - 1, r) || !g.solid(c - 1, r), right = is(c + 1, r) || !g.solid(c + 1, r), upright = (up || down) && !(left && right && !(up && down));
    kit.use(c, r).paint([0.17, 0.15, 0.13], S.STEEL, 0.6, 0, 0.6);
    let last = null;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI, u = 0.5 - Math.cos(a) * R, z = DEPTH.CUT - Math.sin(a) * 1.1, n = [Math.cos(a), Math.sin(a) * 0.6], p = upright ? [kit.vert(c + u, r, z, n[0], 0, n[1], 0.5, r, 1, 99), kit.vert(c + u, r + 1, z, n[0], 0, n[1], 0.5, r + 1, 1, 99)] : [kit.vert(c, r + u, z, 0, n[0], n[1], 0.5, c, 1, 99), kit.vert(c + 1, r + u, z, 0, n[0], n[1], 0.5, c + 1, 1, 99)]; if (last) { kit.tri(last[0], last[1], p[1]); kit.tri(last[0], p[1], p[0]); } last = p; }
    if (upright) { cuts.add(c, r, gap, 1, DEPTH.CUT); cuts.add(c + 1 - gap, r, gap, 1, DEPTH.CUT); } else { cuts.add(c, r, 1, gap, DEPTH.CUT); cuts.add(c, r + 1 - gap, 1, gap, DEPTH.CUT); }
    kit.paint([0.05, 0.05, 0.05], S.RUBBER); if (upright) for (const y of [0.25, 0.75]) kit.box(c + gap, r + y - 0.02, 0.04, 0.04, 0.2, 0.9).box(c + 1 - gap - 0.04, r + y - 0.02, 0.04, 0.04, 0.2, 0.9);
    const mouth = (x, y, w, h) => kit.paint(theme.trim, S.PAINT, 0.5, 0, 0.2).box(x, y, w, h, -0.3, 1.0);
    if (upright) { if (!is(c, r - 1) && up) { mouth(c - 0.1, r - 0.07, 0.24, 0.17); mouth(c + 0.86, r - 0.07, 0.24, 0.17); } if (!is(c, r + 1) && down) { mouth(c - 0.1, r + 0.9, 0.24, 0.17); mouth(c + 0.86, r + 0.9, 0.24, 0.17); } }
    else { if (!is(c - 1, r) && left) { mouth(c - 0.07, r - 0.1, 0.17, 0.24); mouth(c - 0.07, r + 0.86, 0.17, 0.24); } if (!is(c + 1, r) && right) { mouth(c + 0.9, r - 0.1, 0.17, 0.24); mouth(c + 0.9, r + 0.86, 0.17, 0.24); } }
  }
}
