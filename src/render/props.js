// Loose things and the ROV: one mesh for the whole level, each object moved by its own row in a small texture.
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL, NOISE_GLSL } from './glsl.js';
import { Shape } from './shapes.js';

const BOX = 0.22, WOOD = [0.36, 0.235, 0.125], DARK = [0.055, 0.06, 0.065], STEEL = [0.40, 0.42, 0.43], BRASS = [0.62, 0.42, 0.16];
const around = (n, r, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; fn(Math.cos(a) * r, Math.sin(a) * r, a); } };
const box = (g, c, r, turn) => g.blob(c, r, { square: BOX, seg: 8, rings: 5, turn });

// Modelled around their centre, y up, about the size the sim gives them.
const MODELS = {
  crate(g) {
    for (const z of [-1, 1]) for (let i = 0; i < 4; i++) { const k = 0.85 + 0.25 * ((i * 37 % 10) / 10); g.set({ color: WOOD.map((c) => c * k), gloss: 0.10, glow: 1 }); box(g, [0, -0.33 + i * 0.22, z * 0.40], [0.43, 0.102, 0.022]); }
    for (const x of [-1, 1]) for (let i = 0; i < 4; i++) { g.set({ color: WOOD.map((c) => c * (0.8 + 0.06 * i)), gloss: 0.10, glow: 1 }); box(g, [x * 0.42, -0.33 + i * 0.22, 0], [0.022, 0.102, 0.40]); }
    for (let i = 0; i < 4; i++) { g.set({ color: WOOD.map((c) => c * 1.1), gloss: 0.10, glow: 1 }); box(g, [0, 0.425, -0.32 + i * 0.213], [0.44, 0.022, 0.100]); }
    g.set({ color: WOOD.map((c) => c * 0.72), gloss: 0.12, glow: 1 }); for (const x of [-1, 1]) box(g, [x * 0.40, 0, 0.435], [0.062, 0.455, 0.022]); for (const y of [-1, 1]) box(g, [0, y * 0.40, 0.436], [0.44, 0.060, 0.021]); box(g, [0, 0, 0.434], [0.50, 0.055, 0.018], [0, 0, 0.76]);
    g.set({ color: STEEL, gloss: 0.6, metal: 0.8 }); for (const x of [-1, 1]) for (const y of [-1, 1]) g.blob([x * 0.40, y * 0.40, 0.458], [0.022, 0.022, 0.012], { seg: 6, rings: 4 });
  },
  barrel(g) { drum(g, [0.13, 0.24, 0.27]); },
  fuel(g) { drum(g, [0.55, 0.075, 0.035]); g.set({ color: [0.85, 0.62, 0.08], gloss: 0.4 }).tube([[0, -0.06, 0, 0.3455], [0, 0.08, 0, 0.3455]], { seg: 20, capA: false, capB: false }); box(g.set({ color: DARK, gloss: 0.3 }), [0, 0.01, 0.345], [0.035, 0.050, 0.006], [0, 0, 0.785]); },
  chair(g) {
    g.set({ color: STEEL, gloss: 0.6, metal: 0.7 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.tube([[x * 0.21, -0.40, z * 0.20, 0.016], [x * 0.18, 0.02, z * 0.18, 0.016]], { seg: 6 });
    for (const z of [-1, 1]) g.tube([[-0.18, 0.02, z * 0.18, 0.016], [-0.24, 0.40, z * 0.18, 0.016]], { seg: 6 }); g.set({ color: [0.33, 0.09, 0.05], gloss: 0.35 }); box(g, [0, 0.03, 0], [0.22, 0.032, 0.21]); box(g, [-0.235, 0.29, 0], [0.024, 0.10, 0.19], [0, 0, 0.15]);
  },
  pot(g) { g.set({ color: STEEL, gloss: 0.85, metal: 0.8 }).tube([[0, -0.165, 0, 0.17], [0, -0.15, 0, 0.185], [0, 0.10, 0, 0.19], [0, 0.112, 0, 0.202], [0, 0.125, 0, 0.19], [0, 0.155, 0, 0.09]], { seg: 14 }); g.set({ color: DARK, gloss: 0.4 }).blob([0, 0.172, 0], [0.03, 0.02, 0.03], { seg: 7, rings: 4 }); for (const x of [-1, 1]) g.tube([[x * 0.185, 0.05, -0.05, 0.012], [x * 0.235, 0.05, -0.03, 0.012], [x * 0.235, 0.05, 0.03, 0.012], [x * 0.185, 0.05, 0.05, 0.012]], { seg: 5 }); },
  tray(g) { g.set({ color: STEEL, gloss: 0.8, metal: 0.8 }); box(g, [0, -0.05, 0], [0.25, 0.016, 0.17]); g.set({ color: [0.7, 0.7, 0.66], gloss: 0.6 }).tube([[0.08, -0.03, 0, 0.05], [0.08, 0.0, 0, 0.09]], { seg: 11 }).tube([[-0.13, -0.03, 0.02, 0.035], [-0.13, 0.07, 0.02, 0.040]], { seg: 9 }); },
  toolbox(g) { g.set({ color: [0.50, 0.06, 0.03], gloss: 0.6 }); box(g, [0, -0.05, 0], [0.27, 0.115, 0.12]); g.set({ color: [0.40, 0.05, 0.03], gloss: 0.6 }); box(g, [0, 0.075, 0], [0.275, 0.030, 0.125]); g.set({ color: STEEL, gloss: 0.7, metal: 0.8 }).tube([[-0.13, 0.09, 0, 0.012], [-0.11, 0.155, 0, 0.014], [0.11, 0.155, 0, 0.014], [0.13, 0.09, 0, 0.012]], { seg: 6 }); for (const x of [-1, 1]) box(g, [x * 0.15, 0.05, 0.125], [0.025, 0.035, 0.010]); },
  extinguisher(g) { g.set({ color: [0.62, 0.035, 0.025], gloss: 0.8 }).tube([[0, -0.29, 0, 0.09], [0, -0.28, 0, 0.105], [0, 0.10, 0, 0.105], [0, 0.17, 0, 0.06], [0, 0.20, 0, 0.032]], { seg: 13 }); g.set({ color: DARK, gloss: 0.5 }); box(g, [0.02, 0.245, 0], [0.075, 0.018, 0.018], [0, 0, 0.2]); g.tube([[0.03, 0.21, 0, 0.012], [0.12, 0.16, 0, 0.013], [0.135, -0.02, 0, 0.013], [0.13, -0.10, 0, 0.022]], { seg: 6 }); g.set({ color: [0.75, 0.72, 0.62], gloss: 0.3 }).tube([[0, -0.12, 0, 0.1065], [0, 0.02, 0, 0.1065]], { seg: 13, capA: false, capB: false }); },
  gascan(g) { g.set({ color: [0.60, 0.13, 0.03], gloss: 0.55 }); box(g, [0, -0.03, 0], [0.19, 0.20, 0.085]); box(g, [0.03, 0.19, 0], [0.12, 0.022, 0.022]); g.tube([[-0.09, 0.15, 0, 0.018], [-0.08, 0.20, 0, 0.018]], { seg: 6 }).tube([[-0.13, 0.15, 0, 0.032], [-0.19, 0.245, 0, 0.022]], { seg: 8 }); g.set({ color: [0.45, 0.09, 0.02], gloss: 0.5 }); box(g, [0, -0.03, 0.085], [0.19, 0.012, 0.010], [0, 0, 0.8]); box(g, [0, -0.03, 0.085], [0.19, 0.012, 0.010], [0, 0, -0.8]); },
  bucket(g) { g.set({ color: [0.30, 0.34, 0.36], gloss: 0.6, metal: 0.6 }).tube([[0, -0.19, 0, 0.13], [0, 0.14, 0, 0.185], [0, 0.155, 0, 0.198], [0, 0.165, 0, 0.19], [0, 0.10, 0, 0.17]], { seg: 14 }); g.set({ color: DARK, gloss: 0.5 }).tube([[-0.18, 0.14, 0, 0.008], [-0.12, 0.05, 0.17, 0.008], [0, 0.01, 0.20, 0.008], [0.12, 0.05, 0.17, 0.008], [0.18, 0.14, 0, 0.008]], { seg: 5 }); },
  anchor(g) { g.set({ color: [0.10, 0.105, 0.11], gloss: 0.35, metal: 0.4, glow: 2 }).tube([[0, 0.52, 0, 0.055], [0, -0.55, 0, 0.075]], { seg: 9 }).tube([[-0.34, 0.36, 0, 0.040], [0.34, 0.36, 0, 0.040]], { seg: 8 }).tube([[-0.54, -0.18, 0, 0.035], [-0.42, -0.46, 0, 0.065], [0, -0.62, 0, 0.085], [0.42, -0.46, 0, 0.065], [0.54, -0.18, 0, 0.035]], { seg: 9 }); for (const x of [-1, 1]) g.blob([x * 0.53, -0.18, 0], [0.10, 0.12, 0.075], { seg: 7, rings: 5, turn: [0, 0, x * 0.5] }).blob([x * 0.36, 0.36, 0], [0.06, 0.06, 0.06], { seg: 7, rings: 5 }); const r = []; around(9, 0.095, (x, y) => r.push([x, 0.60 + y, 0, 0.024])); r.push(r[0]); g.tube(r, { seg: 6 }); },
  fish(g) { g.set({ color: [0.33, 0.40, 0.45], gloss: 0.9, metal: 0.3 }).blob([0.03, 0, 0], [0.19, 0.085, 0.045], { seg: 12, rings: 7, cut: (v) => { if (v.x < 0) v.y *= 1 + v.x * 3.4; } }); g.set({ color: [0.22, 0.27, 0.32], gloss: 0.7 }).blob([-0.20, 0, 0], [0.055, 0.075, 0.010], { seg: 6, rings: 5, cut: (v) => { if (v.x > 0) v.y *= 0.35; } }).blob([0.02, 0.085, 0], [0.07, 0.03, 0.008], { seg: 6, rings: 4 }); g.set({ color: [0.02, 0.02, 0.02], gloss: 0.9 }).blob([0.155, 0.018, 0.032], [0.013, 0.013, 0.013], { seg: 6, rings: 4 }); },
  bag(g) { g.set({ color: [0.17, 0.21, 0.15], gloss: 0.10, glow: 3 }).blob([0, -0.03, 0], [0.30, 0.185, 0.17], { square: 0.62, seg: 14, rings: 8, cut: (v) => { v.y += 0.02 * Math.cos(v.x * 14); } }); g.set({ color: [0.09, 0.10, 0.08], gloss: 0.2 }); for (const x of [-0.13, 0.13]) g.tube([[x, 0.12, 0.10, 0.014], [x * 0.7, 0.21, 0.03, 0.014], [x * 0.7, 0.21, -0.03, 0.014], [x, 0.12, -0.10, 0.014]], { seg: 5 }).tube([[x, -0.2, 0.165, 0.012], [x, 0.13, 0.13, 0.012]], { seg: 5 }); },
  bottle(g) { g.set({ color: [0.05, 0.20, 0.09], gloss: 0.95 }).tube([[0, -0.19, 0, 0.055], [0, -0.18, 0, 0.066], [0, 0.03, 0, 0.066], [0, 0.10, 0, 0.026], [0, 0.18, 0, 0.022], [0, 0.185, 0, 0.028], [0, 0.20, 0, 0.026]], { seg: 11 }); g.set({ color: [0.68, 0.62, 0.45], gloss: 0.2 }).tube([[0, -0.12, 0, 0.068], [0, -0.01, 0, 0.068]], { seg: 11, capA: false, capB: false }); },
  monitor(g) { g.set({ color: [0.36, 0.35, 0.30], gloss: 0.35 }); box(g, [0, 0.03, 0.05], [0.29, 0.21, 0.13]); g.blob([0, 0.03, -0.12], [0.20, 0.15, 0.16], { square: 0.6, seg: 9, rings: 6 }); g.set({ color: DARK, gloss: 0.4 }); box(g, [0, -0.225, 0.02], [0.15, 0.022, 0.12]); g.set({ color: [0.02, 0.06, 0.04], gloss: 0.95 }).blob([0, 0.045, 0.175], [0.225, 0.155, 0.020], { square: 0.45, seg: 10, rings: 6 }); },
  gun(g) { const p = { color: [0.05, 0.055, 0.06], gloss: 0.6, metal: 0.5 }; g.set(p); box(g, [0, 0.01, 0], [0.17, 0.036, 0.020]); g.tube([[0.16, 0.022, 0, 0.025], [0.32, 0.022, 0, 0.011], [0.46, 0.022, 0, 0.011]], { seg: 7 }); g.blob([-0.25, -0.012, 0], [0.10, 0.040, 0.016], { square: 0.5, seg: 7, rings: 4 }).blob([0.03, -0.075, 0], [0.026, 0.065, 0.015], { square: 0.5, seg: 6, rings: 4, turn: [0, 0, 0.25] }); },
  rov(g) {
    const shell = { color: [0.80, 0.52, 0.03], gloss: 0.72 }, frame = { color: [0.09, 0.10, 0.11], gloss: 0.5, metal: 0.4 };
    g.set(shell).blob([-0.02, 0.17, 0], [0.42, 0.125, 0.26], { square: 0.5, seg: 14, rings: 7 }); g.set({ color: DARK, gloss: 0.3 }); box(g, [-0.05, 0.17, 0.262], [0.16, 0.040, 0.006]);
    g.set(frame); for (const z of [-1, 1]) { g.tube([[-0.36, 0.08, z * 0.21, 0.020], [-0.34, -0.26, z * 0.21, 0.020], [0.30, -0.26, z * 0.21, 0.020], [0.34, 0.08, z * 0.21, 0.020]], { seg: 6 }).tube([[-0.40, -0.285, z * 0.21, 0.026], [0.38, -0.285, z * 0.21, 0.026]], { seg: 6 }); }
    g.set({ color: [0.20, 0.21, 0.22], gloss: 0.6, metal: 0.6 }).tube([[-0.25, -0.08, 0, 0.10], [0.12, -0.08, 0, 0.10]], { seg: 11 }).tube([[-0.40, -0.02, 0.15, 0.085], [-0.29, -0.02, 0.15, 0.085]], { seg: 11 }).tube([[-0.40, -0.02, -0.15, 0.085], [-0.29, -0.02, -0.15, 0.085]], { seg: 11 });
    g.set({ color: DARK, gloss: 0.9 }).blob([0.22, -0.06, 0], [0.105, 0.105, 0.105], { seg: 11, rings: 8 }); g.set({ color: BRASS, gloss: 0.8, metal: 0.8 }).tube([[0.17, -0.06, 0, 0.115], [0.21, -0.06, 0, 0.115]], { seg: 12 });
    for (const z of [-0.17, 0.17]) { g.set(frame).tube([[0.30, 0.06, z, 0.045], [0.39, 0.06, z, 0.055]], { seg: 9 }); g.set({ color: [1.0, 0.93, 0.78], gloss: 0.5, glow: 9 }).blob([0.392, 0.06, z], [0.014, 0.046, 0.046], { seg: 9, rings: 5 }); }
    g.set(frame).tube([[0.20, -0.20, 0.10, 0.026], [0.42, -0.24, 0.10, 0.024], [0.52, -0.16, 0.10, 0.020]], { seg: 7 }).set({ color: STEEL, gloss: 0.8, metal: 0.9 }).tube([[0.555, -0.14, 0.085, 0.09], [0.555, -0.14, 0.115, 0.09]], { seg: 14 });
  },
  photo(g) { g.set({ color: [0.75, 0.70, 0.58], gloss: 0.4 }); box(g, [0, 0, 0], [0.15, 0.115, 0.010]); g.set({ color: [0.34, 0.24, 0.13], gloss: 0.6 }); box(g, [0, 0.01, 0.010], [0.125, 0.082, 0.005]); g.set({ color: [0.62, 0.47, 0.28], gloss: 0.6 }).blob([-0.035, 0.012, 0.015], [0.022, 0.026, 0.004], { seg: 7, rings: 5 }).blob([0.035, 0.016, 0.015], [0.022, 0.026, 0.004], { seg: 7, rings: 5 }).blob([-0.035, -0.036, 0.015], [0.036, 0.028, 0.004], { seg: 7, rings: 5 }).blob([0.035, -0.036, 0.015], [0.036, 0.030, 0.004], { seg: 7, rings: 5 }); },
};
function drum(g, color) { g.set({ color, gloss: 0.5, metal: 0.15, glow: 2 }).tube([[0, -0.46, 0, 0.32], [0, -0.455, 0, 0.342], [0, -0.17, 0, 0.334], [0, -0.155, 0, 0.350], [0, -0.14, 0, 0.334], [0, 0.14, 0, 0.334], [0, 0.155, 0, 0.350], [0, 0.17, 0, 0.334], [0, 0.455, 0, 0.342], [0, 0.465, 0, 0.330], [0, 0.44, 0, 0.318]], { seg: 20 }); g.set({ color: color.map((c) => c * 0.6), gloss: 0.4 }).tube([[0.17, 0.44, 0.05, 0.04], [0.17, 0.468, 0.05, 0.04]], { seg: 8 }); }

const built = new Map();
const model = (kind) => { const k = MODELS[kind] ? kind : 'crate'; if (!built.has(k)) { const g = new Shape(); MODELS[k](g); built.set(k, g); } return built.get(k); };

const VERT = /* glsl */ `
uniform sampler2D uRows;
attribute vec3 aCol; attribute vec4 aMat; attribute vec2 aOwn;
varying vec3 vPos, vNor, vCol, vAt; varying vec3 vMat; varying vec2 vMore;
void main() {
  vec4 a = texelFetch(uRows, ivec2(0, int(aOwn.x + 0.5)), 0), b = texelFetch(uRows, ivec2(1, int(aOwn.x + 0.5)), 0);
  float cy = cos(b.x), sy = sin(b.x), cz = cos(a.z), sz = sin(a.z);
  mat3 m = mat3(cz, sz, 0.0, -sz, cz, 0.0, 0.0, 0.0, 1.0) * mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  vNor = m * normal; vPos = m * (position * a.w) + vec3(a.x, -a.y, b.y); vCol = aCol; vMat = vec3(aMat.y, aMat.z, aOwn.y); vAt = position; vMore = b.zw;
  gl_Position = a.w > 0.0 ? projectionMatrix * viewMatrix * vec4(vPos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = /* glsl */ `
precision highp float;
${LIGHT_GLSL}
${NOISE_GLSL}
varying vec3 vPos, vNor, vCol, vAt; varying vec3 vMat; varying vec2 vMore;
void main() {
  vec2 world = vec2(vPos.x, -vPos.y); vec3 n = normalize(vNor), col = vCol; float gloss = vMat.x, kind = vMat.z;
  if (kind > 0.5 && kind < 1.5) { float g = vnoise(vec2(vAt.x * 5.0 + vAt.z * 7.0, vAt.y * 46.0 + vAt.z * 9.0)); col *= 0.72 + 0.5 * g; }                             // wood grain
  else if (kind > 1.5 && kind < 2.5) { float r = smoothstep(0.52, 0.74, fbm(vAt.xy * 7.0 + vAt.z * 5.0 + vMore.y * 20.0)); col = mix(col, vec3(0.20, 0.085, 0.035), r * 0.75); gloss *= 1.0 - r * 0.8; } // rust
  else if (kind > 2.5 && kind < 3.5) col *= 0.8 + 0.4 * vnoise(vAt.xy * 60.0);
  vec3 light = lightAt(world), c = shade(world, n, col, gloss, vMat.y) + col * uAmbient;
  c += light * pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) * 0.18;
  if (kind > 8.5) c += vCol * vMore.x * 6.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Props {
  constructor(shared) {
    this.shared = shared; this.group = new THREE.Group(); this.key = null; this.loads = new Map();
    this.material = new THREE.ShaderMaterial({ uniforms: { ...shared.uniforms, uRows: { value: null } }, vertexShader: VERT, fragmentShader: FRAG });
  }
  setLevel(sim) { this.key = null; this.loads.clear(); this.sync(sim); }

  // The list of things only changes when something is added, so the mesh is welded again only then.
  list(sim) {
    const out = this.items ||= []; out.length = 0;
    for (const p of sim.props) out.push(p); for (const r of sim.rovs || []) out.push(r); for (const p of sim.pickups) if (p.kind === 'memory') out.push(p);
    for (const h of sim.humans) if (h.carry && h.alive && !h.gone) { let c = this.loads.get(h.id); if (!c) this.loads.set(h.id, (c = { id: 'load-' + h.id, kind: h.carry, a: 0 })); c.x = h.x + h.face * 0.42; c.y = h.y - 1.12; out.push(c); }
    return out;
  }
  sync(sim) {
    const items = this.list(sim), was = this.key; let same = !!was && was.length === items.length; for (let i = 0; same && i < items.length; i++) same = was[i] === items[i].id;
    if (same) return items; this.key = items.map((p) => p.id); this.clear(); if (!items.length) return items;
    const pos = [], nor = [], col = [], mat = [], own = [], idx = [];
    items.forEach((p, row) => { const g = model(this.kindOf(p)), base = pos.length / 3; pos.push(...g.pos); nor.push(...g.nor); col.push(...g.col); mat.push(...g.mat); for (let i = 3; i < g.bone.length; i += 4) own.push(row, g.bone[i]); for (const i of g.idx) idx.push(i + base); });
    const geo = new THREE.BufferGeometry(), put = (n, a, k) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); put('position', pos, 3); put('normal', nor, 3); put('aCol', col, 3); put('aMat', mat, 4); put('aOwn', own, 2); geo.setIndex(idx);
    this.rows = new Float32Array(items.length * 8); this.tex = this.material.uniforms.uRows.value = new THREE.DataTexture(this.rows, 2, items.length, THREE.RGBAFormat, THREE.FloatType);
    this.mesh = new THREE.Mesh(geo, this.material); this.mesh.frustumCulled = false; this.group.add(this.mesh);
    return items;
  }
  kindOf(p) { return p.kind === 'memory' ? 'photo' : p.kind || 'rov'; }

  frame(sim) {
    const items = this.sync(sim); if (!items.length) return;
    const t = this.shared.uniforms.uTime.value, d = this.rows;
    items.forEach((p, i) => {
      const o = i * 8, seed = ((i * 0.618) % 1); let x = p.x, y = p.y, a = -(p.a || 0), yaw = (seed - 0.5) * 0.9, z = (seed - 0.5) * 0.35, lamp = 0;
      if (!p.kind) { // the ROV looks where its lamp points
        const c = Math.cos(p.aim || 0), tilt = Math.asin(Math.max(-1, Math.min(1, Math.sin(p.aim || 0)))); const want = c < 0 ? -Math.PI + 0.35 : -0.35; this.yaw ||= new Map(); const y0 = this.yaw.get(p.id) ?? want, y1 = y0 + (want - y0) * 0.12; this.yaw.set(p.id, y1); yaw = y1;
        a = p.broken ? 0.5 : -tilt * 0.5 * Math.sign(c || 1) + Math.sin(t * 1.3) * 0.04 - (p.vx || 0) * 0.03; y += p.broken ? 0 : Math.sin(t * 1.7) * 0.05; lamp = p.lampOn ? 1 : 0; z = 0;
        if (p.lampOn) this.shared.addLight({ x: x + Math.cos(p.aim) * 0.45, y: y + Math.sin(p.aim) * 0.3, color: p.host ? [0.3, 0.85, 1] : [1, 0.93, 0.78], r: 11, cone: 0.42, aim: p.aim, intensity: 1.6, bodies: false });
      } else if (p.kind === 'memory') { y += Math.sin(t * 1.4 + seed * 9) * 0.06; yaw = Math.sin(t * 0.8 + seed * 7) * 0.7; a = 0.12; z = 0.1; }
      else if (['crate', 'barrel', 'fuel', 'monitor'].includes(p.kind)) yaw *= 0.45; else if (p.kind === 'gun' || p.kind === 'fish') yaw *= 0.3;
      d[o] = x; d[o + 1] = y; d[o + 2] = a; d[o + 3] = p.broken && p.kind ? 0 : 1; d[o + 4] = yaw; d[o + 5] = z; d[o + 6] = lamp; d[o + 7] = seed;
    });
    this.tex.needsUpdate = true;
  }

  clear() { if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); this.tex.dispose(); this.mesh = null; } }
  dispose() { this.clear(); this.material.dispose(); }
}
