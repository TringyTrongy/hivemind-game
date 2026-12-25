// The colony itself: body, tendrils, filaments, threads. Reads sim.creature and adds everything that only matters to the eye.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, damp, lerp } from '../config.js';
import { BODY_VERT, BODY_FRAG, MAX_LOBES, MAX_LIGHTS } from './creature-glsl.js';
import { Ribbons, Rope, RIBBON } from './ribbons.js';

const TAU = Math.PI * 2, ROPE = 13, HAIR = 7, STEP = 1 / 60;
const FLESH = [0.026, 0.045, 0.062], FLESH_CORE = [0.30, 0.85, 1.0], VIOLET = [0.62, 0.42, 1.0], WHITE = [1, 0.95, 1], VEIL = [0.13, 0.21, 0.25];
const HAIRS = [18, 36, 60, 84];

// Every person keeps a slightly different colour of cold: teal, cyan, blue, violet, now and then a pale green or rose.
export function lightHue(h, out = [0, 0, 0]) {
  const a = 0.42 + 0.42 * h, k = 0.70;
  for (let i = 0; i < 3; i++) { const t = Math.abs(((a + [1, 2 / 3, 1 / 3][i]) % 1) * 6 - 3) - 1; out[i] = 1 + (clamp(t, 0, 1) - 1) * k; }
  return out;
}
// Ropes have few points: easing them toward their neighbours hides the corners.
const ease = (p, i, n) => (i <= 0 || i >= n - 1 ? p[i * 2] : p[i * 2] * 0.5 + (p[i * 2 - 2] + p[i * 2 + 2]) * 0.25), easeY = (p, i, n) => (i <= 0 || i >= n - 1 ? p[i * 2 + 1] : p[i * 2 + 1] * 0.5 + (p[i * 2 - 1] + p[i * 2 + 3]) * 0.25);
const hyp = (x, y) => Math.sqrt(x * x + y * y); // Math.hypot is slow and leaves garbage
const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export class CreatureView {
  constructor(shared) {
    this.shared = shared;
    this.under = new Ribbons(shared, 176, 30); this.front = new Ribbons(shared, 120, 24);
    const lobes = Array.from({ length: MAX_LOBES }, () => new THREE.Vector4()), cords = Array.from({ length: MAX_LOBES }, () => new THREE.Vector4());
    this.u = {
      uLobe: { value: lobes }, uCord: { value: cords }, uLobes: { value: 0 }, uLights: { value: 0 }, uBox: { value: new THREE.Vector4() },
      uLight: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) }, uLightHue: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
      uState: { value: new THREE.Vector4() }, uHeart: { value: new THREE.Vector4() }, uToUv: { value: new THREE.Vector2() }, uDetail: { value: 1 }, uGulp: { value: new THREE.Vector4() },
    };
    this.body = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...shared.uniforms, ...this.u }, vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.body.frustumCulled = false;
    this.group = new THREE.Group(); this.group.add(this.under.mesh, this.body, this.front.mesh);
    this.under.mesh.renderOrder = 10; this.body.renderOrder = 11; this.front.mesh.renderOrder = 12;
    this.reset();
  }

  reset() {
    this.arms = []; this.hairs = []; this.lights = []; this.threads = new Map(); this.grabRope = new Rope(ROPE);
    this.lead = { x: 1, y: 0 }; this.left = 0; this.t = 0; this.dying = 0; this.ghosts = null; this.glow = 0; this.engulf = 0; this.veils = []; this.veil = 0; this.fed = 0; this.nerves = [];
  }
  setLevel(sim) { this.reset(); this.sim = sim; }

  frame(sim, events, dt, view) {
    const cr = sim.creature; if (!cr || cr.hidden) { this.group.visible = false; return; }
    if (this.creature !== cr) { this.creature = cr; this.reset(); } // a reload makes a new body
    this.t += dt; this.left = Math.min(this.left + dt, 0.1);
    const fed = cr.feast > 0 && cr.alive ? Math.min(1, cr.feast) : 0;
    this.fed += (fed - this.fed) * damp(4, dt); this.glow = Math.max(0, this.glow - dt * 1.6, cr.surge || 0, this.fed * (0.45 + 0.2 * Math.sin(sim.t * 11))); // full of voices, it burns at the edges
    this.dying = cr.alive === false ? Math.min(1, this.dying + dt / 1.5) : 0;
    this.attend(sim, cr, dt);
    this.nodes = this.bodyNodes(cr, dt);
    // Out in the open sea, with nothing left to hide from, it unfolds.
    this.veil += ((sim.flags?.under && cr.alive ? 1 : 0) - this.veil) * damp(0.7, dt);
    for (const e of events) if (e.type === 'thread_in') this.nerves.push({ x: e.x, y: e.y, t: 0, seed: rnd(sim.t), big: !this.known }), this.known = true;
    this.placeLights(cr, dt);
    let steps = 0; while (this.left >= STEP && steps++ < 4) { this.left -= STEP; this.stepRopes(sim, cr); }
    this.under.begin(); this.front.begin();
    this.drawArms(sim, cr); this.drawHairs(cr); this.drawThreads(sim, cr); this.drawGrab(sim, cr); this.drawNerves(dt); this.drawVeils(cr);
    this.under.end(); this.front.end();
    this.fillBody(sim, cr, view);
    this.castLight(cr);
    this.group.visible = this.dying < 1;
  }

  // It has no eyes. What it wants is what it leans toward.
  attend(sim, cr, dt) {
    let ax = cr.ax, ay = cr.ay;
    if (ax === undefined) { const c = sim.camera; ax = cr.x + (c.x - cr.x - cr.vx * 0.16) * 8; ay = cr.y + (c.y - cr.y - cr.vy * 0.1) * 8; }
    let dx = ax - cr.x + cr.vx * 0.15, dy = ay - cr.y + cr.vy * 0.15; const d = hyp(dx, dy) || 1, k = damp(7, dt), m = Math.min(1, d / 1.5);
    this.lead.x += ((dx / d) * m - this.lead.x) * k; this.lead.y += ((dy / d) * m - this.lead.y) * k;
  }

  // Lobes to draw: the sim's own, or, after death, copies that drift apart.
  bodyNodes(cr, dt) {
    if (cr.alive !== false) { this.ghosts = null; return cr.nodes; }
    if (!this.ghosts) this.ghosts = cr.nodes.map((n, i) => ({ x: n.x, y: n.y, r: n.r, vx: n.vx * 0.2 + (rnd(i) - 0.5) * 3 + (n.x - cr.x) * 1.6, vy: n.vy * 0.2 + (rnd(i + 50) - 0.6) * 2.4 + (n.y - cr.y) * 1.4 }));
    for (const g of this.ghosts) { g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= 1 - 1.6 * dt; g.vy = g.vy * (1 - 1.6 * dt) + 0.5 * dt; g.r *= 1 - 0.75 * dt; }
    return this.ghosts;
  }

  placeLights(cr, dt) {
    const list = this.lights, nodes = this.nodes, n = Math.min(cr.lights.length, MAX_LIGHTS), k = damp(10, dt);
    if (cr.alive === false) { for (const l of list) { l.y -= dt * (0.5 + l.seed * 0.7); l.x += Math.sin(this.t * 2 + l.seed * 30) * dt * 0.5; l.on = Math.max(0, l.on - dt * 0.5); } return; }
    while (list.length > n) list.pop();
    for (let i = 0; i < n; i++) {
      const src = cr.lights[i], node = nodes[n > 1 ? Math.floor((i * Math.max(1, nodes.length * 0.72)) / n) : 0] || nodes[0], a = src.seed * TAU + this.t * 0.35 * (src.seed > 0.5 ? 1 : -1);
      const tx = node.x + Math.cos(a) * node.r * 0.4 + this.lead.x * 0.05, ty = node.y + Math.sin(a) * node.r * 0.4 + this.lead.y * 0.05;
      const l = list[i] || (list[i] = { x: tx, y: ty, on: this.t < 0.2 ? 1 : 0, flare: this.t < 0.2 ? 0 : 1, seed: src.seed, rgb: lightHue(src.hue) });
      if (l.seed !== src.seed) { l.seed = src.seed; l.rgb = lightHue(src.hue); }
      l.x += (tx - l.x) * k; l.y += (ty - l.y) * k; if (hyp(tx - l.x, ty - l.y) > 1.5) { l.x = tx; l.y = ty; }
      l.on = Math.min(1, l.on + dt * 2.5); l.flare = Math.max(0, l.flare - dt * 0.9);
      const beat = Math.sin(this.t * (0.9 + src.seed * 0.7) + src.seed * 40);
      l.power = (l.on * (0.72 + 0.28 * beat * Math.abs(beat)) + l.flare * 2.2) * (1 + 0.7 * this.veil);
    }
  }

  stepRopes(sim, cr) {
    const nodes = this.nodes, wet = cr.inWater, down = wet ? -1.2 : 13, keep = wet ? 0.90 : 0.955, t = (this.time = (this.time || 0) + STEP);
    const list = cr.alive === false ? [] : cr.tendrils;
    while (this.arms.length < list.length) this.arms.push({ rope: new Rope(ROPE), seed: rnd(this.arms.length + 3), grip: 0, node: -1 });
    this.arms.length = list.length;
    for (let i = 0; i < list.length; i++) {
      const td = list[i], arm = this.arms[i], root = nodes[td.node % nodes.length], held = td.state !== 'slack';
      if (arm.node !== td.node) { arm.node = td.node; }
      const d = hyp(td.x - root.x, td.y - root.y);
      arm.grip = td.state === 'grip' ? Math.min(1, arm.grip + STEP * 9) : Math.max(0, arm.grip - STEP * 7);
      const slackLen = wet ? 1.5 + arm.seed * 1.6 : 0.9 + arm.seed * 1.1;
      const load = clamp(cr.speed / 5, 0, 1);
      arm.d = d;
      arm.rope.step(root.x, root.y, td.x, td.y, held, held ? d * (1.13 - 0.11 * load) + 0.05 : slackLen, wet ? 0 : -cr.vx * 0.4, down, keep, t, 16, arm.seed, 6);
    }
    this.stepHairs(cr, t, wet);
    this.stepVeils(cr, t);
    if (cr.grab) {
      const g = cr.grab, r = nodes[0], d = hyp(g.x - r.x, g.y - r.y);
      this.grabRope.step(r.x, r.y, g.x, g.y, true, d * 1.05 + 0.1, 0, 8, 0.94, t, 30, 0.4, 7);
    } else this.grabRope.fresh = true;
    for (const th of this.threads.values()) if (th.live) th.rope.step(th.x0, th.y0, th.x1, th.y1, true, hyp(th.x1 - th.x0, th.y1 - th.y0) * 1.04 + 0.1, 0, 2, 0.93, t, 26, th.seed, 5);
  }

  // Fine hairs around the rim. They bristle outward at rest, stream behind in motion, reach toward the aim.
  stepHairs(cr, t, wet) {
    const nodes = this.nodes, want = cr.alive === false ? 0 : Math.min(HAIRS[this.shared.quality ?? 2], 12 + cr.mass * 8);
    while (this.hairs.length < want) { const i = this.hairs.length; this.hairs.push({ rope: new Rope(HAIR), seed: rnd(i + 0.5), a: rnd(i + 91) * TAU, k: i, long: rnd(i + 200) > 0.8 }); }
    this.hairs.length = want;
    let cx = 0, cy = 0; for (const n of nodes) { cx += n.x; cy += n.y; } cx /= nodes.length; cy /= nodes.length;
    for (const h of this.hairs) {
      const n = nodes[(h.k * 5 + 1) % nodes.length], ox = n.x - cx, oy = n.y - cy, base = Math.atan2(oy, ox), spin = (h.seed - 0.5) * 2.4, a = hyp(ox, oy) > 0.12 ? base + spin : h.a;
      let dx = Math.cos(a), dy = Math.sin(a);
      dx += this.lead.x * 0.35; dy += this.lead.y * 0.35;
      const x0 = n.x + dx * n.r * 0.55, y0 = n.y + dy * n.r * 0.55, len = (h.long ? 1.0 : 0.42 + 0.35 * h.seed) * (wet ? 1.7 : 1) * (0.8 + cr.mass * 0.03);
      h.rope.step(x0, y0, 0, 0, false, len, dx * 42, dy * 42 + (wet ? 0 : 7), wet ? 0.86 : 0.89, t, 34, h.seed, 2);
    }
  }

  // Long gossamer trains, a body length and more, that only the open sea has room for.
  stepVeils(cr, t) {
    const want = this.veil > 0.02 ? [3, 5, 8, 10][this.shared.quality ?? 2] : 0; if (!want) { this.veils.length = 0; return; }
    while (this.veils.length < want) this.veils.push({ rope: new Rope(ROPE), seed: rnd(this.veils.length + 40) });
    this.veils.forEach((v, i) => { const n = this.nodes[(i * 5 + 2) % this.nodes.length], a = v.seed * TAU; v.rope.step(n.x, n.y, 0, 0, false, (4 + 5 * v.seed) * this.veil, Math.cos(a) * 5 - cr.vx * 1.5, Math.sin(a) * 4 - 7 - cr.vy * 1.5, 0.93, t, 26, v.seed, 4); });
  }
  drawVeils(cr) {
    this.veils.forEach((v, i) => {
      const rgb = this.lights.length ? this.lights[i % this.lights.length].rgb : FLESH_CORE, R = this.under, o = R.add(ROPE, RIBBON.HAIR, v.seed, 0.9 * this.veil, 0.8 * this.veil, VEIL, rgb); if (o < 0 || v.rope.fresh) return;
      for (let k = 0; k < ROPE; k++) { const s = k / (ROPE - 1), j = o + k * 4; R.data[j] = ease(v.rope.p, k, ROPE); R.data[j + 1] = easeY(v.rope.p, k, ROPE); R.data[j + 2] = 0.05; R.data[j + 3] = (0.05 + 0.17 * Math.sin(Math.min(1, s * 1.5) * 2.4)) * (1 - 0.8 * s) * (0.8 + 0.4 * Math.sin(this.t * 1.7 + s * 9 + i)); }
    });
  }

  // The moment a mind opens: light runs out from the skull along paths that were not there before.
  drawNerves(dt) {
    this.nerves = this.nerves.filter((n) => (n.t += dt) < (n.big ? 1.9 : 0.9));
    for (const n of this.nerves) {
      const life = n.big ? 1.9 : 0.9, k = n.t / life, count = n.big ? 16 : 8, size = (n.big ? 3.4 : 1.4) * (1 - Math.exp(-n.t * 5)), fade = Math.min(1, n.t * 20) * (1 - k) ** 1.5;
      for (let i = 0; i < count; i++) {
        const o = this.front.add(9, RIBBON.THREAD, rnd(i + n.seed * 50), 1.2, fade, VIOLET, WHITE); if (o < 0) return;
        let a = (i / count) * TAU + rnd(i + n.seed * 9) * 0.5, x = n.x, y = n.y; const len = size * (0.55 + 0.6 * rnd(i * 3.1 + n.seed)) / 8;
        for (let j = 0; j < 9; j++) { const d = this.front.data, q = o + j * 4; d[q] = x; d[q + 1] = y; d[q + 2] = 0.8; d[q + 3] = 0.10 * (1 - j / 10); a += (rnd(i * 17 + j * 3.7 + n.seed * 31) - 0.5) * 1.5; x += Math.cos(a) * len; y += Math.sin(a) * len; }
      }
      this.shared.addLight({ x: n.x, y: n.y, color: VIOLET, r: n.big ? 9 : 5, intensity: 0.7 * fade });
    }
  }

  drawArms(sim, cr) {
    const thick = 0.082 + 0.0045 * cr.mass, R = this.under, bright = (1 - cr.dim) * 0.8, a = 1 - 0.55 * cr.dim;
    for (let i = 0; i < this.arms.length; i++) {
      const arm = this.arms[i], p = arm.rope.p, o = R.add(ROPE, RIBBON.FLESH, arm.seed, bright, a, FLESH, FLESH_CORE), td = cr.tendrils[i];
      if (o < 0 || !td) break;
      const w = thick * (0.75 + 0.5 * arm.seed) * clamp(1.25 - (arm.d || 0) * 0.09, 0.6, 1.1), z = (arm.seed - 0.6) * 0.5;
      for (let k = 0; k < ROPE; k++) {
        const s = k / (ROPE - 1), pad = arm.grip * Math.exp(-((1 - s) ** 2) * 160) * 0.075;
        R.data[o + k * 4] = ease(p, k, ROPE); R.data[o + k * 4 + 1] = easeY(p, k, ROPE); R.data[o + k * 4 + 2] = lerp(z, 0.3, arm.grip * s); R.data[o + k * 4 + 3] = w * (1 - 0.86 * s ** 0.65) * (1 + 0.9 * Math.exp(-s * 7)) + pad * (1 - 0.5 * (k === ROPE - 1)) + (k === ROPE - 1 ? 0.004 : 0);
      }
      if (arm.grip > 0.05 && td.state !== 'reach') this.drawToes(sim, td, arm, w, bright, a);
    }
  }

  // Where a tendril holds on it splays into little hooks that lie flat on the surface.
  drawToes(sim, td, arm, w, bright, alpha) {
    const at = (x, y) => (sim.solidAt(Math.floor(x), Math.floor(y)) ? 1 : 0), e = 0.12, x = td.ax, y = td.ay;
    const nx = at(x - e, y) - at(x + e, y), ny = at(x, y - e) - at(x, y + e), flat = nx || ny, base = flat ? Math.atan2(nx, -ny) : 0;
    for (let i = 0; i < 4; i++) {
      const o = this.under.add(4, RIBBON.FLESH, arm.seed + i, bright, alpha, FLESH, FLESH_CORE); if (o < 0) return;
      const side = i % 2 ? 1 : -1, a = flat ? base + (side < 0 ? Math.PI : 0) : (i / 4) * TAU + arm.seed * 6, len = (0.16 + 0.17 * rnd(arm.seed * 90 + i)) * arm.grip * (i > 1 ? 0.6 : 1), lift = flat ? (i > 1 ? 0.07 : 0.025) : 0;
      for (let k = 0; k < 4; k++) {
        const s = k / 3, curl = Math.sin(s * 2.6) * lift, d = this.under.data, j = o + k * 4;
        d[j] = x + Math.cos(a) * len * s + nx * curl; d[j + 1] = y + Math.sin(a) * len * s + ny * curl; d[j + 2] = 0.34 + i * 0.03; d[j + 3] = (w * 0.42 + 0.008) * (1 - 0.8 * s);
      }
    }
  }

  drawHairs(cr) {
    const bright = (1 - cr.dim) * 0.8, a = 0.75 * (1 - 0.5 * cr.dim);
    for (const h of this.hairs) {
      const rgb = this.lights.length ? this.lights[h.k % this.lights.length].rgb : FLESH_CORE, front = h.k % 4 === 0;
      const R = front ? this.front : this.under, o = R.add(HAIR, RIBBON.HAIR, h.seed, bright, a, VEIL, rgb); if (o < 0) continue;
      for (let k = 0; k < HAIR; k++) { const s = k / (HAIR - 1), j = o + k * 4; R.data[j] = h.rope.p[k * 2]; R.data[j + 1] = h.rope.p[k * 2 + 1]; R.data[j + 2] = front ? 0.6 : 0.1; R.data[j + 3] = 0.022 * (1 - 0.6 * s); }
    }
  }

  // One strand to the mind it is entering, and a fainter one to every mind it holds.
  drawThreads(sim, cr) {
    for (const th of this.threads.values()) th.live = false;
    const add = (h, k, alpha) => {
      let th = this.threads.get(h.id); if (!th) this.threads.set(h.id, (th = { rope: new Rope(ROPE), seed: rnd(this.threads.size + 7) }));
      const n = this.nodes[0], hx = h.x - h.face * 0.06, hy = h.y - h.h * 0.88;
      th.live = true; th.x0 = n.x; th.y0 = n.y; th.x1 = lerp(n.x, hx, k); th.y1 = lerp(n.y, hy, k);
      const o = this.front.add(ROPE, RIBBON.THREAD, th.seed, k < 1 ? 1.2 : 0.4, alpha, VIOLET, WHITE); if (o < 0) return;
      const p = th.rope.p, d = this.front.data; for (let i = 0; i < ROPE; i++) { d[o + i * 4] = ease(p, i, ROPE); d[o + i * 4 + 1] = easeY(p, i, ROPE); d[o + i * 4 + 2] = 0.8; d[o + i * 4 + 3] = 0.11 + (k < 1 ? 0.05 : 0); }
      if (k < 1) for (const s of [-1, 1]) { // two more wind round it while it feels its way
        const q = this.front.add(ROPE, RIBBON.THREAD, th.seed + s * 0.2, 0.6, alpha * 0.6, VIOLET, WHITE); if (q < 0) break; const nx = th.y0 - th.y1, ny = th.x1 - th.x0, l = hyp(nx, ny) || 1;
        for (let i = 0; i < ROPE; i++) { const f = i / (ROPE - 1), w = Math.sin(f * 15 - this.t * 11) * s * 0.24 * Math.sin(f * Math.PI); d[q + i * 4] = p[i * 2] + (nx / l) * w; d[q + i * 4 + 1] = p[i * 2 + 1] + (ny / l) * w; d[q + i * 4 + 2] = 0.8; d[q + i * 4 + 3] = 0.06; }
      }
      if (k < 1) this.shared.addLight({ x: p[ROPE * 2 - 2], y: p[ROPE * 2 - 1], color: VIOLET, r: 2.2, intensity: 0.7 });
    };
    if (cr.thread) { const h = sim.byId(cr.thread.id); if (h) add(h, clamp(cr.thread.k * 1.5, 0.02, 0.999), 1); }
    for (const h of sim.humans) if (h.host && !h.gone) add(h, 1, 0.5);
    for (const [id, th] of this.threads) if (!th.live) this.threads.delete(id);
  }

  drawGrab(sim, cr) {
    const g = cr.grab; if (!g || this.grabRope.fresh) return;
    const p = this.grabRope.p, target = g.id ? sim.byId(g.id) : null, coil = target && (g.kind === 'human' || g.kind === 'prop'), o = this.front.add(16, RIBBON.FLESH, 0.37, 0.8, 1, FLESH, FLESH_CORE); if (o < 0) return;
    const d = this.front.data, thick = 0.13 + cr.mass * 0.006, K = coil ? 8 : 15, wide = !coil ? 0 : g.kind === 'human' ? 0.27 : Math.max(target.w, target.h) * 0.5, span = hyp(g.x - p[0], g.y - p[1]), last = (ROPE - 1) * (1 - Math.min(0.5, wide / Math.max(span, 0.1)));
    for (let k = 0; k <= K; k++) { const f = (k / K) * last, i = Math.min(Math.floor(f), ROPE - 2), t = f - i, j = o + k * 4; d[j] = lerp(ease(p, i, ROPE), ease(p, i + 1, ROPE), t); d[j + 1] = lerp(easeY(p, i, ROPE), easeY(p, i + 1, ROPE), t); d[j + 2] = 0.45; d[j + 3] = thick * (1 - 0.35 * (k / K)) + (coil ? 0 : 0.1 * Math.exp(-((1 - k / K) ** 2) * 90)); }
    if (!coil) return;
    // Wind the last stretch around whatever it holds.
    const tall = g.kind === 'human' ? 0.42 : target.h * 0.3, dir = p[ROPE * 2 - 8] >= g.x ? 1 : -1, rise = p[ROPE * 2 - 7] > g.y ? -1 : 1;
    for (let k = 9; k < 16; k++) { const s = (k - 9) / 6, a = s * 7.4, j = o + k * 4; d[j] = g.x + Math.cos(a) * wide * dir; d[j + 1] = g.y + lerp(-tall, tall, s) * rise; d[j + 2] = Math.sin(a) * 0.4 + 0.05; d[j + 3] = thick * (0.62 - 0.4 * s); }
  }

  get star() { return this.shared.opts?.star || 0; } // behind the title it is lit like what it is

  fillBody(sim, cr, view) {
    const nodes = this.nodes, u = this.u, lobes = u.uLobe.value, cords = u.uCord.value, t = this.t, big = 1 + 0.02 * cr.mass + 0.4 * this.veil;
    let c = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const put = (x, y, r, seed, px = 0, py = 0, cord = 0) => { if (c >= MAX_LOBES) return; lobes[c].set(x, y, r, seed); cords[c].set(px, py, cord, seed); c++; x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    const swell = this.engulf = lerp(this.engulf, cr.eating ? Math.sin(clamp(cr.eating.k, 0, 1) * Math.PI) : 0, 0.3);
    nodes.forEach((n, i) => {
      const parent = nodes[i < 3 ? 0 : (i * 3 + 1) % Math.min(i, 9)], breath = 1 + 0.05 * Math.sin(t * 1.4 + i * 1.9) + swell * 0.18;
      put(n.x, n.y, Math.max(0.03, n.r * big * breath), rnd(i + 0.3), parent.x, parent.y, i ? 1 : 0);
    });
    // Stray lobes stay joined by a neck of flesh.
    if (cr.alive !== false) for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i]; let near = null, bd = 9; for (let j = 0; j < i; j++) { const d = hyp(nodes[j].x - n.x, nodes[j].y - n.y); if (d < bd) { bd = d; near = nodes[j]; } }
      if (near && bd > (n.r + near.r) * 0.95) for (let k = 1; k < 3; k++) put(lerp(n.x, near.x, k / 3), lerp(n.y, near.y, k / 3), Math.min(n.r, near.r) * 0.62, rnd(i + k * 0.31), near.x, near.y, 0);
    }
    const h = nodes[0]; u.uGulp.value.set(0, 0, 0, 0);
    if (cr.alive !== false) {
      const reach = 0.30 + 0.05 * Math.sqrt(cr.mass); put(h.x + this.lead.x * reach, h.y + this.lead.y * reach, 0.27 * big, 0.77, h.x, h.y, 1);
      for (const arm of this.arms) { const p = arm.rope.p; if (!arm.rope.fresh) { put(p[2], p[3], 0.13 + 0.04 * arm.seed, arm.seed, 0, 0, 0); if (arm.seed > 0.55 && this.shared.quality > 0) for (let k = 2; k < 6; k++) put(p[k * 2], p[k * 2 + 1], (0.15 - k * 0.019) * (0.8 + 0.4 * rnd(arm.seed * 9 + k)), rnd(arm.seed * 31 + k), p[k * 2 - 2], p[k * 2 - 1], 0.6); } }
      if (cr.grab && !this.grabRope.fresh) { const p = this.grabRope.p; put(p[2], p[3], 0.24, 0.2); put(p[4], p[5], 0.17, 0.3); }
      if (cr.eating) { const e = sim.byId(cr.eating.id); if (e) { const k = clamp(cr.eating.k * 2.4, 0, 1); u.uGulp.value.set(e.x, e.y - 0.85, cr.eating.k, swell); for (let i = 0; i < 3; i++) put(e.x, e.y - 0.35 - i * 0.5, 0.1 + 0.34 * k, 0.1 + i * 0.3, h.x, h.y, 1); } }
    }
    u.uLobes.value = c; u.uBox.value.set(x0 - 0.75, y0 - 0.75, x1 + 0.75, y1 + 0.75);
    this.lights.forEach((l, i) => { u.uLight.value[i].set(l.x, l.y, (l.power || 0) * (1 + 1.1 * this.veil + 0.35 * this.fed + 0.75 * this.star), l.seed); u.uLightHue.value[i].set(l.rgb[0], l.rgb[1], l.rgb[2]); });
    u.uLights.value = this.lights.length;
    u.uState.value.set(cr.hurt || 0, cr.dim || 0, this.glow, this.dying); u.uHeart.value.set(cr.x, cr.y, this.lead.x, this.lead.y); u.uDetail.value = clamp((view.scale * (this.shared.uniforms.uResolution.value.y || view.h) / view.h - 28) / 44, 0, 1); u.uToUv.value.set(view.scale / view.w, view.scale / view.h);
  }

  // Many lights, few lamps: neighbours are merged so that a big body does not eat the light budget.
  castLight(cr) {
    const lit = 1 - (cr.dim || 0) * 0.97, groups = Math.min(4, this.lights.length);
    for (let g = 0; g < groups; g++) {
      let x = 0, y = 0, w = 0; const c = [0, 0, 0];
      for (let i = g; i < this.lights.length; i += groups) { const l = this.lights[i], p = (l.power || 0) * lit; x += l.x * p; y += l.y * p; w += p; for (let k = 0; k < 3; k++) c[k] += l.rgb[k] * p; }
      if (w > 0.03) this.shared.addLight({ x: x / w, y: y / w, color: [c[0] / w, c[1] / w, c[2] / w], r: 3.4 + 0.12 * cr.mass + 6 * this.veil + 3 * this.fed + 2 * this.star, intensity: 0.24 * w ** 0.7 * (1 + 2.2 * this.veil + 0.9 * this.fed + 0.55 * this.star) });
    }
  }

  dispose() { this.under.dispose(); this.front.dispose(); this.body.geometry.dispose(); this.body.material.dispose(); }
}
