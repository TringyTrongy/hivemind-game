import * as THREE from '../../vendor/three.module.min.js';

// Surface kinds understood by the "uber" material (materials.js).
export const S = { PAINT: 0, STEEL: 1, RUST: 2, WOOD: 3, CLOTH: 4, SMOOTH: 5, GLOW: 6, TEXT: 7, RUBBER: 8, ROCK: 9, LIQUID: 10, SCREEN: 11, BRASS: 12, TREAD: 13, CORR: 14, FLESH: 15, WINDOW: 16 };

const CHUNK = 24, STRIDE = { position: 3, normal: 4, color: 4, aMat: 4, aFace: 4 };

class Bucket {
  constructor() { this.n = 0; this.cap = 1024; this.data = {}; for (const k in STRIDE) this.data[k] = new Float32Array(this.cap * STRIDE[k]); this.index = []; }
  grow() { this.cap *= 2; for (const k in STRIDE) { const a = new Float32Array(this.cap * STRIDE[k]); a.set(this.data[k]); this.data[k] = a; } }
  geometry() {
    const g = new THREE.BufferGeometry(), cut = (k) => this.data[k].subarray(0, this.n * STRIDE[k]), bytes = (k, scale) => { const a = cut(k), b = scale === 127 ? new Int8Array(a.length) : new Uint8Array(a.length); for (let i = 0; i < a.length; i++) b[i] = Math.max(scale === 127 ? -127 : 0, Math.min(scale, Math.round(a[i] * scale))); return new THREE.BufferAttribute(b, STRIDE[k], true); };
    g.setAttribute('position', new THREE.BufferAttribute(cut('position').slice(), 3)); g.setAttribute('normal', bytes('normal', 127));
    g.setAttribute('color', bytes('color', 255)); g.setAttribute('aMat', bytes('aMat', 255)); g.setAttribute('aFace', new THREE.BufferAttribute(cut('aFace').slice(), 4));
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.index), 1) : new THREE.BufferAttribute(new Uint16Array(this.index), 1));
    g.computeBoundingSphere();
    return g;
  }
}

// A tiny modelling kit. Coordinates are world units with y DOWN, like the sim; z is toward the viewer.
// Colours are linear albedo; they are stored as square roots to keep the dark ones precise.
export class Kit {
  constructor(chunked = false) { this.chunked = chunked; this.buckets = new Map(); this.stack = []; this.m = [1, 0, 0, 1, 0, 0, 0]; this.paint([0.3, 0.3, 0.3]); this.b = null; if (!chunked) this.use(0, 0); }

  use(x, y) { const key = this.chunked ? Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK) : 0; this.b = this.buckets.get(key); if (!this.b) this.buckets.set(key, (this.b = new Bucket())); return this; }
  meshes(material) { return [...this.buckets.values()].filter((b) => b.n).map((b) => new THREE.Mesh(b.geometry(), material)); }
  geometry() { return this.b.geometry(); }

  // Everything drawn inside `fn` is placed at (x, y, z), turned by `rot` (clockwise on screen) and scaled.
  at(x, y, z, fn, rot = 0, sx = 1, sy = sx) {
    const [a, b, c, d, e, f, g] = this.m, s = Math.sin(rot), k = Math.cos(rot), old = this.m;
    const p = [k * sx, s * sx, -s * sy, k * sy, x, y];
    this.m = [a * p[0] + c * p[1], b * p[0] + d * p[1], a * p[2] + c * p[3], b * p[2] + d * p[3], a * x + c * y + e, b * x + d * y + f, g + z];
    if (!this.stack.length) this.use(this.m[4], this.m[5]);
    this.stack.push(0); fn(this); this.stack.pop(); this.m = old;
    return this;
  }

  paint(color, kind = S.PAINT, gloss = 0.35, glow = 0, seed = 0.5) { this.c = [Math.sqrt(color[0]), Math.sqrt(color[1]), Math.sqrt(color[2])]; this.mat = [kind / 32, gloss, glow, seed]; return this; }

  vert(x, y, z, nx, ny, nz, u, v, w, h) {
    const b = this.b; if (b.n >= b.cap) b.grow();
    const i = b.n++, m = this.m, d = b.data;
    const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], NX = m[0] * nx + m[2] * ny, NY = m[1] * nx + m[3] * ny, l = Math.hypot(NX, NY, nz) || 1;
    d.position[i * 3] = X; d.position[i * 3 + 1] = -Y; d.position[i * 3 + 2] = z + m[6];
    d.normal[i * 4] = NX / l; d.normal[i * 4 + 1] = -NY / l; d.normal[i * 4 + 2] = nz / l; // four bytes each: aligned for the GPU
    d.color.set(this.c, i * 4); d.aMat.set(this.mat, i * 4);
    d.aFace[i * 4] = u; d.aFace[i * 4 + 1] = v; d.aFace[i * 4 + 2] = w; d.aFace[i * 4 + 3] = h;
    return i;
  }
  tri(a, b, c) { this.b.index.push(a, b, c); }

  // Four corners in order around the face, a shared normal, and the size of the face for edge wear.
  face(p, n, w, h, uv = null) {
    const t = uv || [0, 0, w, 0, w, h, 0, h], i = p.map((q, k) => this.vert(q[0], q[1], q[2], n[0], n[1], n[2], t[k * 2], t[k * 2 + 1], w, h));
    this.tri(i[0], i[1], i[2]); this.tri(i[0], i[2], i[3]);
    return this;
  }

  // Box with its top left corner at (x, y). `skip` leaves faces out: any of 'l r t b f'.
  box(x, y, w, h, z0, z1, skip = '') {
    const X = x + w, Y = y + h, d = z1 - z0;
    if (!skip.includes('f')) this.face([[x, y, z1], [X, y, z1], [X, Y, z1], [x, Y, z1]], [0, 0, 1], w, h);
    if (!skip.includes('t')) this.face([[x, y, z0], [X, y, z0], [X, y, z1], [x, y, z1]], [0, -1, 0], w, d);
    if (!skip.includes('b')) this.face([[x, Y, z1], [X, Y, z1], [X, Y, z0], [x, Y, z0]], [0, 1, 0], w, d);
    if (!skip.includes('l')) this.face([[x, y, z0], [x, y, z1], [x, Y, z1], [x, Y, z0]], [-1, 0, 0], d, h);
    if (!skip.includes('r')) this.face([[X, y, z1], [X, y, z0], [X, Y, z0], [X, Y, z1]], [1, 0, 0], d, h);
    return this;
  }

  // Cylinder or cone. (x, y, z) is the start of its axis, `len` runs along +axis. axis 'x' | 'y' | 'z'.
  cyl(x, y, z, r, len, axis = 'y', r2 = r, seg = 12, caps = true) {
    const pt = (a, k, rad) => { const c = Math.cos(a), s = Math.sin(a); return axis === 'y' ? [[x + c * rad, y + k * len, z + s * rad], [c, 0, s]] : axis === 'x' ? [[x + k * len, y + c * rad, z + s * rad], [0, c, s]] : [[x + c * rad, y + s * rad, z + k * len], [c, s, 0]]; };
    const ring = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; for (const k of [0, 1]) { const [p, n] = pt(a, k, k ? r2 : r); ring.push(this.vert(...p, ...n, 0.5, k * Math.abs(len), 1, Math.abs(len))); } }
    for (let i = 0; i < seg; i++) { const a = i * 2; this.tri(ring[a], ring[a + 1], ring[a + 3]); this.tri(ring[a], ring[a + 3], ring[a + 2]); }
    if (caps) for (const k of axis === 'z' ? [1] : [0, 1]) this.fan(pt, k, k ? r2 : r, axis, seg);
    return this;
  }
  fan(pt, k, r, axis, seg) {
    if (r < 1e-3) return;
    const s = k ? 1 : -1, n = axis === 'y' ? [0, s, 0] : axis === 'x' ? [s, 0, 0] : [0, 0, s], c = this.vert(...pt(0, k, 0)[0], ...n, r, r, 2 * r, 2 * r);
    let last = -1;
    for (let i = 0; i <= seg; i++) { const v = this.vert(...pt((i / seg) * Math.PI * 2, k, r)[0], ...n, 0, r, 2 * r, 2 * r); if (last >= 0) this.tri(c, last, v); last = v; }
  }

  // Flat ring facing the viewer with an outer and an inner wall: portholes, flanges, wheels, gauges.
  ring(x, y, z, r, inner, depth, seg = 20) {
    let a = null;
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), w = r - inner;
      const v = [this.vert(x + c * r, y + s * r, z + depth, c * 0.5, s * 0.5, 1, 0, 0.5, w, 1), this.vert(x + c * inner, y + s * inner, z + depth, -c * 0.5, -s * 0.5, 1, w, 0.5, w, 1), this.vert(x + c * r, y + s * r, z, c, s, 0, 0.5, 0.5, 1, 1), this.vert(x + c * r, y + s * r, z + depth, c, s, 0, 0.5, 0.5, 1, 1), this.vert(x + c * inner, y + s * inner, z, -c, -s, 0, 0.5, 0.5, 1, 1), this.vert(x + c * inner, y + s * inner, z + depth, -c, -s, 0, 0.5, 0.5, 1, 1)];
      if (a) for (const [p, q] of [[0, 1], [2, 3], [4, 5]]) { this.tri(a[p], a[q], v[q]); this.tri(a[p], v[q], v[p]); }
      a = v;
    }
    return this;
  }
  disc(x, y, z, r, seg = 18) {
    const c = this.vert(x, y, z, 0, 0, 1, r, r, 2 * r, 2 * r); let last = -1;
    for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, v = this.vert(x + Math.cos(t) * r, y + Math.sin(t) * r, z, 0, 0, 1, 0, r, 2 * r, 2 * r); if (last >= 0) this.tri(c, last, v); last = v; }
    return this;
  }

  // Ball or ellipsoid; `half` keeps the upper part only (domes).
  ball(x, y, z, rx, ry = rx, rz = rx, half = false, seg = 12) {
    const rows = half ? 4 : 7, grid = [];
    for (let j = 0; j <= rows; j++) { const p = (j / rows) * (half ? Math.PI / 2 : Math.PI); for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, nx = Math.sin(p) * Math.cos(t), ny = -Math.cos(p), nz = Math.sin(p) * Math.sin(t); grid.push(this.vert(x + nx * rx, y + ny * ry, z + nz * rz, nx / rx, ny / ry, nz / rz, 0.5, 0.5, 1, 1)); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; this.tri(grid[a], grid[b], grid[b + 1]); this.tri(grid[a], grid[b + 1], grid[a + 1]); }
    return this;
  }

  // Pipe through a list of [x, y, z] points, with collars at the joints.
  pipe(points, r, collar = true) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]; this.rod(a, b, r);
      if (collar) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], q = (p, s) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s]; if (l > r * 5) { this.rod(q(a, r * 1.4), q(a, r * 2.2), r * 1.35); this.rod(q(b, -r * 2.2), q(b, -r * 1.4), r * 1.35); } }
      if (i < points.length - 1) this.ball(b[0], b[1], b[2], r * 1.02, r * 1.02, r * 1.02, false, 8);
    }
    return this;
  }
  rod(a, b, r, seg = 8) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1, k = d.map((v) => v / len), up = Math.abs(k[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const s = cross(k, up), sl = Math.hypot(...s), u = s.map((v) => v / sl), w = cross(k, u); let last = null;
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2, n = u.map((v, j) => v * Math.cos(t) + w[j] * Math.sin(t)), e = [a, b].map((p, j) => this.vert(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, ...n, 0.5, j * len, 1, len));
      if (last) { this.tri(last[0], last[1], e[1]); this.tri(last[0], e[1], e[0]); }
      last = e;
    }
    return this;
  }
  // A sagging cable between two points.
  cable(a, b, r, sag = 0.3, n = 8) {
    let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; this.rod(p, q, r, 5); p = q; }
    return this;
  }
  // Hanging cloth: a rippled sheet.
  sheet(x, y, w, h, z, ripple = 0.08, n = 8, taper = 0) {
    const g = [];
    for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / 4, k = 1 - taper * v, q = Math.sin(u * 9 + v * 2) * ripple * (0.3 + v), dx = Math.cos(u * 9 + v * 2) * 9 * ripple / w; g.push(this.vert(x + w / 2 + (u - 0.5) * w * k, y + v * h, z + q, -dx, 0, 1, u * w, v * h, w, h)); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; this.tri(g[a], g[b], g[b + 1]); this.tri(g[a], g[b + 1], g[a + 1]); }
    return this;
  }
  poly(pts, z, n = [0, 0, 1]) { const v = pts.map(([x, y]) => this.vert(x, y, z, ...n, 0.5, 0.5, 1, 1)); for (let i = 1; i < v.length - 1; i++) this.tri(v[0], v[i], v[i + 1]); return this; }
  // A thick outline standing out from the wall, for gussets and brackets.
  slab(pts, z0, z1) {
    this.poly(pts, z1);
    pts.forEach(([x, y], i) => { const [a, b] = pts[(i + 1) % pts.length], l = Math.hypot(a - x, b - y) || 1; this.face([[x, y, z0], [x, y, z1], [a, b, z1], [a, b, z0]], [(b - y) / l, -(a - x) / l, 0], z1 - z0, l); });
    return this;
  }
  // A quad that shows a rectangle of the print atlas. `r` = [u0, v0, u1, v1].
  print(x, y, w, h, z, r) { this.face([[x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]], [0, 0, 1], 1, 1, [r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]]); return this; }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
