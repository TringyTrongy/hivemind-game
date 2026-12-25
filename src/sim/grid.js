import { TILE, BACK, TILE_CHARS } from '../config.js';

// Turns the ASCII map into tile arrays and a list of entity rectangles.
export function parseMap(def) {
  const rows = def.map, h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const tiles = new Uint8Array(w * h), back = new Uint8Array(w * h), marks = new Map();
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = rows[r][c] ?? '#';
      let code = TILE_CHARS[ch];
      if (def.legend && def.legend[ch]) {
        code = TILE_CHARS[def.legend[ch].under ?? '.'] ?? TILE_CHARS['.'];
        if (!marks.has(ch)) marks.set(ch, []);
        marks.get(ch).push([c, r]);
      }
      [tiles[r * w + c], back[r * w + c]] = code ?? TILE_CHARS['.'];
    }
  }
  return { grid: makeGrid(w, h, tiles, back), rects: groupMarks(marks) };
}

function groupMarks(marks) {
  const out = [];
  for (const [ch, cells] of marks) {
    const left = new Set(cells.map(([c, r]) => c + ',' + r));
    let index = 0;
    for (const [c, r] of cells) {
      if (!left.delete(c + ',' + r)) continue;
      const box = { ch, index: index++, x0: c, y0: r, x1: c + 1, y1: r + 1 }, queue = [[c, r]];
      while (queue.length) {
        const [a, b] = queue.pop();
        box.x0 = Math.min(box.x0, a); box.x1 = Math.max(box.x1, a + 1);
        box.y0 = Math.min(box.y0, b); box.y1 = Math.max(box.y1, b + 1);
        for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (left.delete(p + ',' + q)) queue.push([p, q]);
      }
      out.push(box);
    }
  }
  return out;
}

function makeGrid(w, h, tiles, back) {
  const at = (c, r) => (c < 0 || r < 0 || c >= w || r >= h ? TILE.SOLID : tiles[r * w + c]);
  return {
    w, h, tiles, back, at,
    solid: (c, r) => at(c, r) === TILE.SOLID,
    backAt: (c, r) => (c < 0 || r < 0 || c >= w || r >= h ? BACK.ROOM : back[r * w + c]),
    stands: (c, r) => { const t = at(c, r); return t === TILE.SOLID || t === TILE.PLATFORM || t === TILE.LADDER_TOP || t === TILE.NARROW; },
    ladder: (c, r) => { const t = at(c, r); return t === TILE.LADDER || t === TILE.LADDER_TOP; },
  };
}

// First blocked cell along a segment (DDA). `solid(c, r)` decides what blocks.
export function raycast(solid, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  let c = Math.floor(x0), r = Math.floor(y0);
  const sc = Math.sign(dx), sr = Math.sign(dy);
  const tdx = sc ? Math.abs(1 / dx) : Infinity, tdy = sr ? Math.abs(1 / dy) : Infinity;
  let tx = sc > 0 ? (c + 1 - x0) * tdx : sc < 0 ? (x0 - c) * tdx : Infinity;
  let ty = sr > 0 ? (r + 1 - y0) * tdy : sr < 0 ? (y0 - r) * tdy : Infinity;
  if (solid(c, r)) return { t: 0, x: x0, y: y0, c, r, nx: 0, ny: 0 };
  for (;;) {
    let t, nx = 0, ny = 0;
    if (tx < ty) { t = tx; tx += tdx; c += sc; nx = -sc; } else { t = ty; ty += tdy; r += sr; ny = -sr; }
    if (t > 1) return null;
    if (solid(c, r)) return { t, x: x0 + dx * t, y: y0 + dy * t, c, r, nx, ny };
  }
}

// Pushes a circle out of solid cells. Returns the summed push so the caller can kill velocity into walls.
export function pushCircle(solid, o, rad) {
  let hx = 0, hy = 0;
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (let r = Math.floor(o.y - rad); r <= Math.floor(o.y + rad); r++) {
      for (let c = Math.floor(o.x - rad); c <= Math.floor(o.x + rad); c++) {
        if (!solid(c, r)) continue;
        const px = Math.max(c, Math.min(o.x, c + 1)), py = Math.max(r, Math.min(o.y, r + 1));
        let dx = o.x - px, dy = o.y - py, d = Math.hypot(dx, dy);
        if (d >= rad) continue;
        if (d < 1e-6) { // centre is inside the cell: leave by the nearest open side
          const sides = [[o.x - c, -1, 0], [c + 1 - o.x, 1, 0], [o.y - r, 0, -1], [r + 1 - o.y, 0, 1]]
            .filter(([, sx, sy]) => !solid(c + sx, r + sy)).sort((a, b) => a[0] - b[0]);
          if (!sides.length) continue;
          const [dist, sx, sy] = sides[0];
          o.x += sx * (dist + rad); o.y += sy * (dist + rad); hx += sx; hy += sy;
        } else {
          const k = (rad - d) / d;
          o.x += dx * k; o.y += dy * k; hx += dx / d; hy += dy / d;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return hx || hy ? { x: hx, y: hy } : null;
}

// Moves a box by its velocity against solid cells, one axis at a time. `o` has x (centre), y (bottom), w, h, vx, vy.
export function moveBox(solid, stands, o, dt, dropThrough = false) {
  const hit = { left: false, right: false, floor: false, ceil: false, vx: o.vx, vy: o.vy };
  const hw = o.w / 2, e = 1e-3;
  let nx = o.x + o.vx * dt;
  const top = Math.floor(o.y - o.h + e), bot = Math.floor(o.y - e);
  if (o.vx > 0) {
    const c = Math.floor(nx + hw);
    for (let r = top; r <= bot; r++) if (solid(c, r) && !solid(Math.floor(o.x), r)) { nx = c - hw - e; o.vx = 0; hit.right = true; break; }
  } else if (o.vx < 0) {
    const c = Math.floor(nx - hw);
    for (let r = top; r <= bot; r++) if (solid(c, r) && !solid(Math.floor(o.x), r)) { nx = c + 1 + hw + e; o.vx = 0; hit.left = true; break; }
  }
  o.x = nx;
  let ny = o.y + o.vy * dt;
  const l = Math.floor(o.x - hw + e), rr = Math.floor(o.x + hw - e);
  if (o.vy >= 0) {
    const from = Math.floor(o.y + e - 1e-9), to = Math.floor(ny + e);
    outer: for (let r = Math.max(from, 0); r <= to; r++) {
      for (let c = l; c <= rr; c++) {
        const oneWay = !dropThrough && r >= o.y - 0.05 && stands(c, r);
        if (solid(c, r) || oneWay) { if (r >= o.y - 0.3) { ny = r; o.vy = 0; hit.floor = true; break outer; } }
      }
    }
  } else {
    const r = Math.floor(ny - o.h);
    for (let c = l; c <= rr; c++) if (solid(c, r)) { ny = r + 1 + o.h + e; o.vy = 0; hit.ceil = true; break; }
  }
  o.y = ny;
  return hit;
}
