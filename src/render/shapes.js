// Small modelling kit: soft low-poly parts welded into one geometry, with everything a part needs to know stored on its vertices.
import * as THREE from '../../vendor/three.module.min.js';

export class Shape {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.mat = []; this.bone = []; this.idx = []; this.set({}); }

  // Paint and rig for the parts that follow. slot: which tint of the wearer applies. mask: only on wearers with that variant bit.
  set(o) { this.now = { color: [0.5, 0.5, 0.5], slot: 0, gloss: 0.3, metal: 0, glow: 0, bone: 0, mask: 0, ...(o.keep ? this.now : {}), ...o }; return this; }

  mesh(points, faces, rig) {
    const base = this.pos.length / 3, n = points.length, nor = new Float32Array(n * 3), s = this.now;
    for (const [a, b, c] of faces) {
      const A = points[a], B = points[b], C = points[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const i of [a, b, c]) { nor[i * 3] += x; nor[i * 3 + 1] += y; nor[i * 3 + 2] += z; }
      this.idx.push(base + a, base + b, base + c);
    }
    points.forEach((p, i) => {
      const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1;
      this.pos.push(p[0], p[1], p[2]); this.nor.push(nor[i * 3] / l, nor[i * 3 + 1] / l, nor[i * 3 + 2] / l);
      const c = s.paint ? s.paint(p) || s.color : s.color; this.col.push(c[0], c[1], c[2]);
      this.mat.push(s.slot, s.gloss, s.metal, s.mask);
      const r = rig ? rig(i, p) : [s.bone, s.bone, 0]; this.bone.push(r[0], r[1], r[2], s.glow);
    });
    return this;
  }

  // Rounded box to ball: square 1 = ball, towards 0.2 = box. r: half sizes. turn: Euler angles.
  blob(c, r, { square = 1, turn = null, seg = 10, rings = 7, cut = null } = {}) {
    const pts = [], f = [], pw = (v) => Math.sign(v) * Math.abs(v) ** square, e = turn && new THREE.Euler(...turn), v = new THREE.Vector3();
    for (let i = 0; i <= rings; i++) for (let j = 0; j < seg; j++) {
      const a = (i / rings - 0.5) * Math.PI, b = (j / seg) * Math.PI * 2, ca = pw(Math.cos(a));
      v.set(pw(Math.cos(b)) * ca * r[0], pw(Math.sin(a)) * r[1], pw(Math.sin(b)) * ca * r[2]); if (cut) cut(v); if (e) v.applyEuler(e);
      pts.push([c[0] + v.x, c[1] + v.y, c[2] + v.z]);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); if (i > 0) f.push([a, a + seg, b]); if (i < rings - 1) f.push([b, a + seg, b + seg]); else if (i === rings - 1) f.push([b, a + seg, b + seg]); }
    return this.mesh(pts, f);
  }

  // A tube along points [x, y, z, rx, rz?, bone0?, bone1?, weight1?]. Caps are closed. Without bones it follows the current one.
  tube(ring, { seg = 9, capA = true, capB = true } = {}) {
    let run = 0, rise = 0; for (let i = 1; i < ring.length; i++) { run += Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][2] - ring[i - 1][2]); rise += Math.abs(ring[i][1] - ring[i - 1][1]); }
    const flat = run < rise * 0.6; // upright things keep level rings
    const pts = [], rigs = [], f = [], up = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), n = ring.length;
    ring.forEach((p, i) => {
      const a = ring[Math.max(0, i - 1)], b = ring[Math.min(n - 1, i + 1)]; up.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (flat || up.lengthSq() < 1e-9) up.copy(Y); const flip = up.y < -1e-6; if (flip) up.negate(); q.setFromUnitVectors(Y, up.normalize());
      for (let j = 0; j < seg; j++) { const t = (j / seg) * Math.PI * 2; v.set(Math.cos(t) * p[3], 0, Math.sin(t) * (p[4] ?? p[3])).applyQuaternion(q); pts.push([p[0] + v.x, p[1] + v.y, p[2] + v.z]); rigs.push(p.length > 5 ? [p[5], p[6] ?? p[5], p[7] ?? 0] : null); }
    });
    const down = ring[n - 1][1] < ring[0][1]; // keep faces pointing out whichever way it was drawn
    const quad = (a, b, c, d) => (down ? f.push([a, b, c], [b, d, c]) : f.push([a, c, b], [b, c, d]));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) quad(i * seg + j, i * seg + ((j + 1) % seg), (i + 1) * seg + j, (i + 1) * seg + ((j + 1) % seg));
    const cap = (row, first) => { const p = ring[row], k = pts.length; pts.push([p[0], p[1], p[2]]); rigs.push(rigs[row * seg]); for (let j = 0; j < seg; j++) { const a = row * seg + j, b = row * seg + ((j + 1) % seg); if (first !== down) f.push([k, a, b]); else f.push([k, b, a]); } };
    if (capA) cap(0, true); if (capB) cap(n - 1, false);
    return this.mesh(pts, f, (i) => rigs[i] || [this.now.bone, this.now.bone, 0]);
  }

  build() {
    const g = new THREE.BufferGeometry(), put = (name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    put('position', this.pos, 3); put('normal', this.nor, 3); put('aCol', this.col, 3); put('aMat', this.mat, 4); put('aBone', this.bone, 4); g.setIndex(this.idx);
    return g;
  }
}
