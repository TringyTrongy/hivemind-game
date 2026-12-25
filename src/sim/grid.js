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
  openAir(tiles, back, w, h);
  return { grid: makeGrid(w, h, tiles, back), rects: groupMarks(marks) };
}

// A catwalk or a ladder out of doors has the sky behind it, not a wall.
function openAir(tiles, back, w, h) {
  const out = [];
  tiles.forEach((t, k) => {
    if (t !== TILE.PLATFORM && t !== TILE.LADDER && t !== TILE.LADDER_TOP) return;
    let sky = 0, room = 0;
    for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) if (tiles[k + d] === TILE.AIR) { if (back[k + d] === BACK.SKY) sky++; else room++; }
    if (sky > room) out.push(k);
  });
  for (const k of out) back[k] = BACK.SKY;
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

// A `solid` function may carry `.boxes`: moving boxes ({x, y, w, h}, centre based) that block as well as the tiles.
// Boxes marked `oneWay` (crates and barrels) hold things up and stop them sideways, but never act as a ceiling.
// With `.noPerch` they do not hold anything up either: the crew cannot find its way from the top of a crate.

// Pushes a circle out of solid cells and boxes. Returns the summed push so the caller can kill velocity into walls.
export function pushCircle(solid, o, rad) {
  const push = { x: 0, y: 0, hit: false };
  if (solid.boxes) for (const b of solid.boxes) pushFromBox(o, rad, b.x - b.w / 2, b.y - b.h / 2, b.x + b.w / 2, b.y + b.h / 2, null, push);
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (let r = Math.floor(o.y - rad); r <= Math.floor(o.y + rad); r++) {
      for (let c = Math.floor(o.x - rad); c <= Math.floor(o.x + rad); c++) {
        if (solid(c, r) && pushFromBox(o, rad, c, r, c + 1, r + 1, solid, push)) moved = true;
      }
    }
    if (!moved) break;
  }
  return push.hit ? push : null;
}

// `solid` is given when the box is a tile: a centre inside it then leaves by a side that is open.
function pushFromBox(o, rad, x0, y0, x1, y1, solid, push) {
  const dx = o.x - Math.max(x0, Math.min(o.x, x1)), dy = o.y - Math.max(y0, Math.min(o.y, y1)), d2 = dx * dx + dy * dy;
  if (d2 >= rad * rad) return false;
  if (d2 > 1e-12) {
    const d = Math.sqrt(d2), k = (rad - d) / d;
    o.x += dx * k; o.y += dy * k; push.x += dx / d; push.y += dy / d;
  } else {
    let best = Infinity, sx = 0, sy = 0;
    const side = (dist, nx, ny) => { if (dist < best && !(solid && solid(x0 + nx, y0 + ny))) { best = dist; sx = nx; sy = ny; } };
    side(o.x - x0, -1, 0); side(x1 - o.x, 1, 0); side(o.y - y0, 0, -1); side(y1 - o.y, 0, 1);
    if (best === Infinity) return false;
    o.x += sx * (best + rad); o.y += sy * (best + rad); push.x += sx; push.y += sy;
  }
  push.hit = true;
  return true;
}

const SKIN = 1e-3, LIP = 0.1;

// Moves a box by its velocity against solid cells and boxes, one axis at a time.
// `o` has x (centre), y (bottom), w, h, vx, vy. Something that starts inside an obstacle may leave it.
export function moveBox(solid, stands, o, dt, dropThrough = false) {
  const hit = { left: false, right: false, floor: false, ceil: false, vx: o.vx, vy: o.vy, box: null };
  if (o.vx) moveSideways(solid, o, dt, hit);
  if (o.vy >= 0) moveDown(solid, stands, o, dt, hit, dropThrough); else moveUp(solid, o, dt, hit);
  return hit;
}

function moveSideways(solid, o, dt, hit) {
  const dir = Math.sign(o.vx), hw = o.w / 2, from = o.x, top = Math.floor(o.y - o.h + SKIN);
  let bottom = Math.floor(o.y - SKIN), x = o.x + o.vx * dt, blocked = false;
  const c = Math.floor(x + dir * hw), own = Math.floor(from);
  if (solid(c, bottom) && o.y - bottom <= LIP && !solid(c, bottom - 1)) { o.y = bottom; bottom--; } // a lip this low trips nobody
  for (let r = top; r <= bottom && !blocked; r++) if (solid(c, r) && !solid(own, r)) { x = dir > 0 ? c - hw - SKIN : c + 1 + hw + SKIN; blocked = true; }
  for (const b of solid.boxes || []) {
    if (b === o.self || o.y - SKIN <= b.y - b.h / 2 + 0.02 || o.y - o.h >= b.y + b.h / 2 - 0.02) continue;
    const edge = b.x - dir * (b.w / 2 + hw + SKIN);
    if ((from - edge) * dir <= 0.02 && (x - edge) * dir > 0) { x = edge; blocked = true; hit.box = b; }
  }
  if (blocked) { o.vx = 0; hit[dir > 0 ? 'right' : 'left'] = true; }
  o.x = x;
}

function moveDown(solid, stands, o, dt, hit, dropThrough) {
  const l = Math.floor(o.x - o.w / 2 + SKIN), rr = Math.floor(o.x + o.w / 2 - SKIN);
  let y = o.y + o.vy * dt, floor = Infinity;
  for (let r = Math.max(0, Math.floor(o.y)); r <= Math.floor(y + SKIN) && floor === Infinity; r++) {
    if (r < o.y - 0.3) continue;
    for (let c = l; c <= rr; c++) if (solid(c, r) || (!dropThrough && r >= o.y - 0.05 && stands(c, r))) { floor = r; break; }
  }
  for (const b of solid.boxes || []) {
    const top = b.y - b.h / 2;
    if (b === o.self || (b.oneWay && solid.noPerch) || Math.abs(o.x - b.x) >= (o.w + b.w) / 2 - 0.02 || top < o.y - 0.12 || top > y + SKIN || top >= floor) continue;
    floor = top; hit.box = b;
  }
  if (floor < Infinity) { y = floor; o.vy = 0; hit.floor = true; }
  o.y = y;
}

function moveUp(solid, o, dt, hit) {
  const l = Math.floor(o.x - o.w / 2 + SKIN), rr = Math.floor(o.x + o.w / 2 - SKIN);
  let y = o.y + o.vy * dt;
  const r = Math.floor(y - o.h), stop = (at) => { y = at + o.h + SKIN; o.vy = 0; hit.ceil = true; };
  for (let c = l; c <= rr; c++) if (solid(c, r)) { stop(r + 1); break; }
  for (const b of solid.boxes || []) {
    const under = b.y + b.h / 2;
    if (b.oneWay || Math.abs(o.x - b.x) >= (o.w + b.w) / 2 - 0.02 || o.y - o.h < under - 0.12 || y - o.h > under) continue;
    stop(under);
  }
  o.y = y;
}

// Is a box (x centre, y bottom) clear of tiles and boxes?
export function boxFree(solid, x, y, w, h, self = null) {
  for (let r = Math.floor(y - h + 0.02); r <= Math.floor(y - 0.02); r++) for (let c = Math.floor(x - w / 2 + 0.02); c <= Math.floor(x + w / 2 - 0.02); c++) if (solid(c, r)) return false;
  for (const b of solid.boxes || []) if (b !== self && !b.oneWay && Math.abs(x - b.x) < (w + b.w) / 2 - 0.02 && Math.abs(y - h / 2 - b.y) < (h + b.h) / 2 - 0.02) return false;
  return true;
}
