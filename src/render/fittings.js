import * as THREE from '../../vendor/three.module.min.js';
import { Kit, S } from './kit.js';
import { LIGHT_GLSL, NOISE_GLSL } from './glsl.js';

const DARK = [0.04, 0.042, 0.045], STEEL = [0.36, 0.38, 0.38], BRASS = [0.5, 0.33, 0.1], RED = [0.45, 0.05, 0.03], WOOD = [0.22, 0.12, 0.055], Z = -0.7;
export const CLEAR = { white: [0.75, 0.75, 0.7], orange: [0.85, 0.27, 0.02], navy: [0.03, 0.12, 0.42], red: [0.6, 0.03, 0.02] };
const each = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
const up = (sim, x, y, max = 40) => { for (let i = 0; i < max; i++) if (sim.grid.solid(Math.floor(x), Math.floor(y) - i)) return y - (Math.floor(y) - i + 1); return Infinity; };

// ---------- lamps: one mesh for all, colours and angles come from a small texture ----------

const LAMPS = {
  tube(k, hang) { k.paint([0.5, 0.52, 0.49], S.PAINT, 0.5).box(-0.66, -0.13, 1.32, 0.09, -0.17, 0.17).slab([[-0.6, -0.13], [-0.5, -0.2], [0.5, -0.2], [0.6, -0.13]], -0.1, 0.1); k.paint([1, 1, 1], S.GLOW, 0.5, 0.75).cyl(-0.58, 0, -0.07, 0.04, 1.16, 'x', 0.04, 8).cyl(-0.58, 0, 0.07, 0.04, 1.16, 'x', 0.04, 8); k.paint(DARK, S.STEEL); for (const x of [-0.62, 0.58]) k.box(x, -0.05, 0.04, 0.1, -0.13, 0.13); for (const x of [-0.45, 0.45]) k.rod([x, -0.18, 0], [x, -hang, 0], 0.016, 5); },
  bulb(k, hang) { k.paint(DARK, S.RUBBER).rod([0, -hang, 0], [0, -0.2, 0], 0.014, 5); k.paint([0.09, 0.14, 0.12], S.PAINT, 0.5).cyl(0, -0.27, 0, 0.06, 0.08, 'y', 0.09, 12).cyl(0, -0.19, 0, 0.09, 0.14, 'y', 0.27, 18, false); k.paint([1, 1, 1], S.GLOW, 0.5, 1).ball(0, -0.02, 0, 0.075, 0.09, 0.075); },
  cage(k, hang) { k.paint(DARK, S.STEEL).rod([0, -hang, 0], [0, -0.2, 0], 0.03, 6); k.paint([0.13, 0.14, 0.13], S.PAINT, 0.4).cyl(0, -0.24, 0, 0.09, 0.12, 'y', 0.12, 12); k.paint([1, 1, 1], S.GLOW, 0.5, 0.85).ball(0, 0, 0, 0.07, 0.12, 0.07); k.paint([0.25, 0.24, 0.2], S.STEEL, 0.5); each(6, (i) => { const a = i * 1.047; let p = [Math.cos(a) * 0.12, -0.12, Math.sin(a) * 0.12]; each(4, (j) => { const t = (j + 1) / 4, r = 0.13 * Math.cos(t * 1.4), q = [Math.cos(a) * r, -0.12 + t * 0.32, Math.sin(a) * r]; k.rod(p, q, 0.009, 4); p = q; }); }); k.cyl(0, 0, 0, 0.135, 0.015, 'y', 0.135, 12, false); },
  flood(k) { k.paint([0.11, 0.12, 0.12], S.PAINT, 0.4).box(-0.42, -0.26, 0.42, 0.52, -0.3, 0.3); each(4, (i) => k.box(-0.5, -0.2 + i * 0.12, 0.09, 0.04, -0.24, 0.24)); k.paint([1, 1, 1], S.GLOW, 0.5, 0.8).box(0, -0.21, 0.02, 0.42, -0.25, 0.25); k.paint([0.14, 0.15, 0.15], S.PAINT, 0.4).slab([[-0.02, -0.3], [0.22, -0.36], [0.22, -0.34], [-0.02, -0.26]], -0.3, 0.3); },
  arc(k) { k.paint([0.09, 0.095, 0.1], S.PAINT, 0.45).cyl(-0.62, 0, 0, 0.27, 0.62, 'x', 0.36, 20); k.paint([0.5, 0.33, 0.03], S.PAINT, 0.4).cyl(-0.1, 0, 0, 0.385, 0.1, 'x', 0.4, 20); k.paint([0.15, 0.15, 0.15], S.STEEL, 0.5); each(4, (i) => k.cyl(-0.58 + i * 0.1, 0, 0, 0.32, 0.035, 'x', 0.32, 18)); k.paint([1, 1, 1], S.GLOW, 0.5, 1).cyl(0.0, 0, 0, 0.32, 0.03, 'x', 0.32, 20); k.paint(DARK, S.STEEL); each(3, (i) => k.box(0.03, -0.17 + i * 0.16, 0.03, 0.02, -0.3, 0.3)); k.rod([-0.62, 0.05, 0], [-0.85, 0.25, 0], 0.04, 6); },
  red(k, hang) { k.paint(DARK, S.PAINT, 0.4).box(-0.16, -0.22, 0.32, 0.1, -0.16, 0.16).rod([0, -hang, 0], [0, -0.2, 0], 0.04, 6); k.paint([1, 1, 1], S.GLOW, 0.5, 0.7).cyl(0, -0.12, 0, 0.12, 0.18, 'y', 0.11, 12).ball(0, 0.06, 0, 0.11, 0.07, 0.11); k.paint(STEEL, S.STEEL, 0.6); each(4, (i) => k.rod([Math.cos(i * 1.57) * 0.15, -0.12, Math.sin(i * 1.57) * 0.15], [Math.cos(i * 1.57) * 0.1, 0.16, Math.sin(i * 1.57) * 0.1], 0.01, 4)); },
  sconce(k) { k.paint(BRASS, S.BRASS, 0.8).box(-0.05, 0, 0.1, 0.26, -1.9, -0.05).cyl(0, 0.1, 0, 0.05, 0.14, 'y', 0.03, 10); k.paint([1, 0.96, 0.9], S.GLOW, 0.5, 0.5).cyl(0, -0.17, 0, 0.17, 0.26, 'y', 0.09, 16); k.paint(BRASS, S.BRASS, 0.9).cyl(0, -0.19, 0, 0.175, 0.025, 'y', 0.175, 16); },
  screen(k) { k.paint([0.09, 0.1, 0.1], S.PAINT, 0.5).box(-0.42, -0.32, 0.84, 0.64, -0.25, 0.05).box(-0.1, 0.32, 0.2, 0.2, -0.2, 0); k.paint([1, 1, 1], S.SCREEN, 0.9, 0.55, 0.8).box(-0.35, -0.26, 0.7, 0.5, 0.05, 0.06); },
  candle(k) { k.paint([0.55, 0.5, 0.38], S.SMOOTH, 0.4).cyl(0, 0.05, 0, 0.045, 0.4, 'y', 0.055, 8); k.paint([1, 0.9, 0.7], S.GLOW, 0.5, 1).ball(0, -0.03, 0, 0.022, 0.06, 0.022, false, 6); },
};
const HALO = { tube: [2.2, 0.16], bulb: [1.7, 0.22], cage: [1.4, 0.2], flood: [2.4, 0.3], arc: [3.6, 0.55], red: [2, 0.4], sconce: [1.5, 0.16], screen: [1.4, 0.08], candle: [1, 0.25], glow: [1.5, 0.3] };

export class Lamps {
  constructor(sim, mats, staticKit) {
    const list = sim.lamps, n = Math.max(1, list.length); this.list = list;
    this.data = new Float32Array(n * 2 * 4); this.tex = new THREE.DataTexture(this.data, n, 2, THREE.RGBAFormat, THREE.FloatType); mats.own.uLamps.value = this.tex;
    const kit = new Kit(), tag = [];
    list.forEach((l, i) => {
      if (l.kind === 'glow') return; // light with no lamp to it: the lights of the deep
      const hang = Math.min(up(sim, l.x, l.y), 14), roof = hang < 13, turns = l.kind === 'flood' || l.kind === 'arc', from = kit.b.n;
      kit.at(l.x, l.y, Z, (k) => (LAMPS[l.kind] || LAMPS.bulb)(k, roof ? hang : 0.3));
      for (let j = from; j < kit.b.n; j++) tag.push(i, l.x, -l.y);
      this.mount(staticKit, l, hang, roof, turns);
    });
    this.mesh = new THREE.Mesh(kit.geometry(), mats.lamp); this.mesh.geometry.setAttribute('aLamp', new THREE.Float32BufferAttribute(tag, 3)); this.mesh.frustumCulled = false; this.mesh.visible = list.length > 0;
    this.halo = this.makeHalo(list, mats); this.halo.visible = list.length > 0;
  }
  mount(k, l, hang, roof, turns) {
    k.at(l.x, l.y, Z, (q) => {
      q.paint(DARK, S.STEEL, 0.4);
      if (turns) { for (const z of [-0.42, 0.36]) q.box(-0.05, roof && hang < 3 ? -hang : -0.1, 0.1, roof && hang < 3 ? hang : 0.2, z, z + 0.05); if (roof && hang < 3) q.box(-0.2, -hang, 0.4, 0.06, -0.45, 0.45); else q.box(-0.06, -0.06, 0.12, 0.12, -1.9, -0.36); q.cyl(0, 0, 0.36, 0.09, 0.09, 'z', 0.09, 10); } else if (!roof && l.kind !== 'sconce' && l.kind !== 'candle' && l.kind !== 'screen') q.box(-0.04, -0.34, 0.08, 0.08, -1.9, 0.02);
      if (l.kind === 'screen') q.box(-0.05, 0.4, 0.1, 0.12, -1.9, -0.05);
      if (l.kind === 'candle') q.paint(BRASS, S.BRASS, 0.7).cyl(0, 0.45, 0, 0.13, 0.03, 'y', 0.1, 12);
    });
  }
  makeHalo(list, mats) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = []; list.forEach((l, i) => { const [r, k] = HALO[l.kind] || HALO.bulb; at.push(l.x, -l.y, r, i + k * 0.9); }); if (!at.length) at.push(0, 0, 0, 0);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.instanceCount = list.length;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uLamps: mats.own.uLamps, uTime: mats.uniforms.uTime }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'attribute vec4 aAt; uniform sampler2D uLamps; varying vec2 vQ; varying vec3 vC; varying vec4 vDir; void main() { float i = floor(aAt.w); vec4 a = texelFetch(uLamps, ivec2(int(i), 0), 0), b = texelFetch(uLamps, ivec2(int(i), 1), 0); vQ = position.xy; vC = a.rgb * fract(aAt.w) / 0.9; vDir = vec4(cos(b.x), -sin(b.x), b.y, 0.0); vec2 p = aAt.xy; gl_Position = projectionMatrix * viewMatrix * vec4(p + position.xy * aAt.z, -0.35, 1.0); }',
      fragmentShader: 'varying vec2 vQ; varying vec3 vC; varying vec4 vDir; void main() { float d = length(vQ); if (d > 1.0) discard; float k = pow(1.0 - d, 3.0) + 0.6 * pow(max(0.0, 1.0 - d * 3.0), 2.0); if (vDir.z > 0.5) { float f = dot(vQ / max(d, 1e-3), vDir.xy); k *= 0.35 + 0.9 * smoothstep(-0.2, 1.0, f); k += 0.7 * pow(max(0.0, 1.0 - abs(vQ.x * vDir.y - vQ.y * vDir.x) * 9.0), 2.0) * pow(1.0 - d, 2.0); } gl_FragColor = vec4(vC * k, 1.0); }',
    }));
    m.frustumCulled = false; m.renderOrder = 6;
    return m;
  }
  frame(glow) {
    const n = this.data.length / 8;
    this.list.forEach((l, i) => { if (i >= n) return; const g = glow[i]; if (g) this.data.set(g, i * 4); const turns = l.kind === 'flood' || l.kind === 'arc'; this.data[(n + i) * 4] = turns ? l.aim : 0; this.data[(n + i) * 4 + 1] = turns ? 1 : 0; });
    this.tex.needsUpdate = true;
  }
}

// ---------- doors ----------

// Drawn upright: thickness along x, height L, from the back wall to the cut. Horizontal hatches are the same thing turned.
const DOORS = {
  slide(k, L, c) { panelDoor(k, L, 0.34, [0.3, 0.34, 0.33]); k.paint([0.02, 0.05, 0.06], S.SMOOTH, 1).box(-0.09, -L / 2 + 0.35, 0.18, 0.5, 0.8, 0.81); },
  clear(k, L, c) { panelDoor(k, L, 0.4, [0.22, 0.25, 0.26]); k.paint(c, S.PAINT, 0.5, 0, 0.3).box(-0.205, -L * 0.16, 0.41, L * 0.32, -2.5, 0.83); k.paint(c, S.GLOW, 0.5, 0.05).box(-0.1, -L * 0.12, 0.2, L * 0.24, 0.83, 0.835); },
  heavy(k, L) { panelDoor(k, L, 0.62, [0.2, 0.1, 0.06]); k.paint([0.15, 0.08, 0.05], S.RUST); each(Math.floor(L / 0.5), (i) => k.box(-0.38, -L / 2 + 0.22 + i * 0.5, 0.76, 0.09, -2.4, 0.84)); k.paint(STEEL, S.STEEL, 0.6).ring(0, 0, 0.84, 0.27, 0.2, 0.07); each(4, (i) => k.rod([0, 0, 0.88], [Math.cos(i * 1.57 + 0.4) * 0.24, Math.sin(i * 1.57 + 0.4) * 0.24, 0.88], 0.025, 5)); },
  bulk(k, L, c, prints) { panelDoor(k, L, 0.8, [0.16, 0.17, 0.17]); const s = prints.stripes.uv; k.paint([0.62, 0.62, 0.62], S.TEXT); each(Math.max(1, Math.round(L)), (i) => { const h = L / Math.max(1, Math.round(L)); k.print(-0.4, -L / 2 + i * h, 0.8, h * 0.5, 0.825, [s[0], s[1], s[0] + (s[2] - s[0]) * 0.4, s[3]]); }); },
  plank(k, L) { let y = -L / 2, i = 0; while (y < L / 2 - 0.05) { const h = Math.min(L / 2 - y, 0.26 + 0.1 * Math.abs(Math.sin(i * 5.1))); k.paint(WOOD.map((v) => v * (0.8 + 0.5 * Math.abs(Math.sin(i * 2.7)))), S.WOOD, 0.2, 0, (i * 0.37) % 1); k.at(0, y + h / 2, 0, (q) => q.box(-0.16, -h / 2 + 0.015, 0.32, h - 0.03, -2.55, 0.62 + 0.18 * Math.abs(Math.sin(i * 3.3))), Math.sin(i * 7.7) * 0.05); y += h; i++; } k.paint(WOOD, S.WOOD).at(0.05, 0, 0, (q) => q.box(-0.07, -L * 0.52, 0.14, L * 1.04, 0.72, 0.82), 0.2 * Math.min(1, 1.5 / L)); k.paint(STEEL, S.STEEL, 0.8); each(5, (j) => k.cyl(-0.03 + 0.06 * (j % 2), -L / 2 + 0.2 + j * (L - 0.4) / 4, 0.82, 0.02, 0.02, 'z', 0.025, 6)); },
  grate(k, L) { k.paint([0.2, 0.2, 0.18], S.STEEL, 0.5); for (let z = -0.8; z <= 0.75; z += 0.22) k.rod([0, -L / 2, z], [0, L / 2, z], 0.028, 6); each(3, (i) => k.box(-0.05, -L / 2 + i * (L / 2 - 0.035), 0.1, 0.07, -0.85, 0.82)); k.paint([0.5, 0.33, 0.03], S.PAINT, 0.4).box(-0.09, -L / 2, 0.18, 0.08, 0.7, 0.86).box(-0.09, L / 2 - 0.08, 0.18, 0.08, 0.7, 0.86); },
  glass(k, L) { k.paint([0.14, 0.15, 0.15], S.STEEL, 0.6).box(-0.12, -L / 2, 0.24, 0.12, -2.55, 0.8).box(-0.12, L / 2 - 0.12, 0.24, 0.12, -2.55, 0.8).box(-0.06, -L / 2, 0.12, L, 0.68, 0.78); },
};
function panelDoor(k, L, t, c) {
  k.paint(c, S.PAINT, 0.45, 0, 0.6).box(-t / 2, -L / 2, t, L, -2.55, 0.8); k.paint(c.map((v) => v * 0.6), S.PAINT, 0.4); for (const y of [-L / 2 + 0.06, L / 2 - 0.12]) k.box(-t / 2 - 0.02, y, t + 0.04, 0.06, -2.5, 0.82);
  for (const s of [-1, 1]) for (let z = -2.2; z < 0.4; z += 0.9) k.box(s > 0 ? t / 2 : -t / 2 - 0.03, -L / 2 + 0.2, 0.03, L - 0.4, z, z + 0.7);
}

export class Doors {
  constructor(sim, mats, staticKit, prints, theme) {
    this.group = new THREE.Group(); this.glass = new THREE.Group(); this.debris = new Debris(mats); this.group.add(this.debris.mesh); this.sim = sim; this.items = [];
    for (const d of sim.doors) {
      const L = Math.max(d.w, d.h), kit = new Kit(), kind = DOORS[d.kind] ? d.kind : 'slide', color = CLEAR[d.color] || CLEAR.white, rot = d.vertical ? 0 : -Math.PI / 2;
      kit.at(0, 0, 0, (k) => DOORS[kind](k, L, color, prints), rot);
      const mesh = new THREE.Mesh(kit.geometry(), mats.uber); this.group.add(mesh);
      const hides = d.vertical ? this.covered(d.x, d.y - d.h / 2, d.h, 0, -1) : this.covered(d.x - d.w / 2, d.y, d.w, -1, 0), item = { mesh, L, hides, kind };
      if (kind === 'glass') { item.pane = this.makePane(L, mats, rot); this.glass.add(item.pane); }
      item.sign = this.frameAround(d, kind, staticKit, theme, mats, color); if (item.sign) this.group.add(item.sign);
      this.items.push(item);
    }
  }
  // Can the leaf slide away behind solid steel?
  covered(x, y, len, dx, dy) { for (let i = 0; i < len; i++) if (!this.sim.grid.solid(Math.floor(x + dx * (i + 0.5)), Math.floor(y + dy * (i + 0.5)))) return false; return true; }
  frameAround(d, kind, k, theme, mats, color) {
    if (kind === 'plank' || kind === 'grate') return null;
    k.at(d.x, d.y, 0, (q) => { q.paint(theme.trim, S.PAINT, 0.45, 0, 0.5); if (d.vertical) q.box(-0.5, -d.h / 2, 1, 0.09, -2.6, 0.93).box(-0.5, d.h / 2 - 0.05, 1, 0.07, -2.6, 0.93); else q.box(-d.w / 2, -0.5, 0.09, 1, -2.6, 0.93).box(d.w / 2 - 0.09, -0.5, 0.09, 1, -2.6, 0.93); });
    if (kind === 'glass' || !d.vertical) return null;
    const s = new Kit(); s.paint([1, 1, 1], S.GLOW, 0.5, 0.35).box(-0.26, -d.h / 2 + 0.015, 0.52, 0.05, 0.93, 0.95);
    const m = new THREE.Mesh(s.geometry(), mats.glowing()); m.position.set(d.x, -d.y, 0);
    m.userData.base = kind === 'clear' ? color : [0.6, 0.75, 0.7];
    return m;
  }
  makePane(L, mats, rot) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, L - 0.2, 3.2), new THREE.ShaderMaterial({
      uniforms: { ...mats.uniforms }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: LIGHT_GLSL + 'varying vec3 vW, vN; uniform sampler2D uGrunge; void main() { vec3 v = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(normalize(vN), v)), 2.0); vec3 l = lightAt(vec2(vW.x, -vW.y)); float s = texture2D(uGrunge, vW.zy * vec2(0.3, 0.2)).a; float streak = smoothstep(0.03, 0.0, abs(fract((vW.y + vW.z) * 0.4) - 0.5)); float edge = step(0.9, abs(vN.z)); gl_FragColor = vec4((vec3(0.35, 0.6, 0.6) * (0.10 + f * 0.4 + s * 0.12 + streak * 0.2) + edge * vec3(0.4, 0.9, 0.8) * 0.5) * l, 0.12 + 0.25 * edge + s * 0.1); }',
    }));
    m.rotation.z = rot; m.renderOrder = 3;
    return m;
  }
  frame(events, dt) {
    this.sim.doors.forEach((d, i) => {
      const it = this.items[i]; if (!it) return;
      const { mesh, pane } = it, away = d.open * (it.L - 0.12), gone = d.broken || (d.open > 0.995 && !it.hides && it.kind !== 'bulk');
      mesh.visible = !d.broken;
      const pull = (d.pull || 0) * 0.05 * Math.sin(this.sim.t * 60);
      if (it.hides) mesh.position.set(d.x + pull - (d.vertical ? 0 : away), -d.y + (d.vertical ? away : 0), 0);
      else { const s = Math.max(0.07, 1 - d.open); mesh.scale.set(d.vertical ? 1 : s, d.vertical ? s : 1, 1); mesh.position.set(d.x + pull - (d.vertical ? 0 : (it.L * (1 - s)) / 2), -d.y + (d.vertical ? (it.L * (1 - s)) / 2 : 0), 0); }
      if (pane) { pane.visible = !gone; pane.position.copy(mesh.position); }
      if (it.sign) { const g = it.sign.material.uniforms.uGlow.value, b = it.sign.userData.base, k = d.broken ? 0.02 : 1; if (d.locked) g.set(0.9 * k, 0.05 * k, 0.03 * k); else if (d.open > 0.5) g.set(0.15 * k, 0.9 * k, 0.4 * k); else g.set(b[0] * k, b[1] * k, b[2] * k); }
    });
    for (const e of events) if (e.type === 'door_break') this.debris.burst(e);
    this.debris.frame(this.sim, dt);
  }
}

const PIECES = 72;
const PIECE_KIND = { plank: [WOOD, S.WOOD], glass: [[0.35, 0.5, 0.5], S.SMOOTH], grate: [[0.2, 0.2, 0.18], S.STEEL], heavy: [[0.2, 0.1, 0.06], S.RUST] };

// Bits of broken doors. They fly, bounce, and then lie there for the rest of the level.
class Debris {
  constructor(mats) {
    this.list = Array.from({ length: PIECES }, () => ({ on: false })); this.next = 0; this.moving = 0;
    const kit = new Kit(); each(PIECES, () => kit.box(-0.5, -0.5, 1, 1, -0.5, 0.5)); this.per = kit.b.n / PIECES;
    this.g = kit.geometry(); this.home = this.g.attributes.position.array.slice(); this.homeN = this.g.attributes.normal.array.slice(); this.g.attributes.position.array.fill(0);
    this.mesh = new THREE.Mesh(this.g, mats.uber); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  burst(e) {
    const [color, kind] = PIECE_KIND[e.kind] || PIECE_KIND.heavy, n = e.kind === 'glass' ? 22 : e.kind === 'plank' ? 14 : 10, L = Math.max(e.w, e.h), c = color.map((v) => Math.round(Math.sqrt(v) * 255)), a = this.g.attributes;
    each(n, (i) => {
      const id = this.next++ % PIECES, p = this.list[id], q = (i / n - 0.5) * L * 0.9, tall = e.h >= e.w, r = Math.random;
      Object.assign(p, { on: true, x: e.x + (tall ? 0 : q), y: e.y + (tall ? q : 0), z: -1.8 + r() * 2.3, vx: (e.dx || 0) * 0.25 + (r() - 0.5) * 7 + Math.sign(e.dx || 0) * 3, vy: (e.dy || 0) * 0.2 - r() * 6, vz: (r() - 0.3) * 1.5, a: r() * 6, va: (r() - 0.5) * 16, still: 0, w: e.kind === 'glass' ? 0.05 + r() * 0.2 : e.kind === 'plank' ? 0.5 + r() * 0.7 : 0.25 + r() * 0.4, h: e.kind === 'glass' ? 0.04 + r() * 0.16 : 0.08 + r() * 0.14, d: e.kind === 'glass' ? 0.03 : 0.1 + r() * 0.25 });
      for (let j = id * this.per; j < (id + 1) * this.per; j++) { a.color.array.set(c, j * 4); a.aMat.array[j * 4] = Math.round((kind / 32) * 255); a.aMat.array[j * 4 + 1] = kind === S.SMOOTH ? 240 : 80; }
    });
    a.color.needsUpdate = a.aMat.needsUpdate = true; this.moving = 3; this.mesh.visible = true;
  }
  frame(sim, dt) {
    if (this.moving <= 0) return;
    this.moving -= dt; const pos = this.g.attributes.position.array, nor = this.g.attributes.normal.array;
    this.list.forEach((p, id) => {
      if (!p.on) return;
      p.vy += 24 * dt; const solid = (x, y) => sim.grid.stands(Math.floor(x), Math.floor(y));
      if (solid(p.x + p.vx * dt, p.y)) p.vx *= -0.3; else p.x += p.vx * dt;
      if (solid(p.x, p.y + p.vy * dt + p.h * 0.5)) { p.vy = p.vy > 2 ? -p.vy * 0.25 : 0; p.vx *= 0.6; p.va *= 0.4; p.a += (Math.round(p.a / Math.PI) * Math.PI - p.a) * 0.3; } else p.y += p.vy * dt;
      p.z = Math.max(-2.3, Math.min(0.55, p.z + p.vz * dt)); if (!p.vy) p.vz *= 0.8; p.a += p.va * dt;
      const c = Math.cos(p.a), s = Math.sin(p.a);
      for (let v = id * this.per; v < (id + 1) * this.per; v++) { const j = v * 3, k = v * 4, x = this.home[j] * p.w, y = this.home[j + 1] * p.h; pos[j] = p.x + c * x - s * y; pos[j + 1] = -p.y + s * x + c * y; pos[j + 2] = p.z + this.home[j + 2] * p.d; nor[k] = c * this.homeN[k] - s * this.homeN[k + 1]; nor[k + 1] = s * this.homeN[k] + c * this.homeN[k + 1]; }
    });
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}

// ---------- levers, panels and the rest ----------

// Each returns the moving or glowing part as its own little model, drawn over a fixed body.
const DEVICES = {
  lever: { body(k) { k.paint([0.4, 0.27, 0.03], S.PAINT, 0.45).box(-0.24, -0.34, 0.48, 0.68, -0.12, 0); k.paint(DARK, S.RUBBER).box(-0.05, -0.26, 0.1, 0.52, 0, 0.01); }, part(k) { k.paint(STEEL, S.STEEL, 0.8).box(-0.03, -0.42, 0.06, 0.44, 0.04, 0.1); k.paint([1, 1, 1], S.GLOW, 0.5, 0.18).ball(0, -0.46, 0.07, 0.085); }, move: (m, d, q) => { m.rotation.z = -(q * 1.5 - 0.75); } },
  valve: { body(k) { k.paint([0.16, 0.2, 0.2], S.PAINT, 0.5).cyl(-0.55, 0, -0.35, 0.13, 1.1, 'x', 0.13, 12); for (const x of [-0.42, 0.34]) k.cyl(x, 0, -0.35, 0.2, 0.08, 'x', 0.2, 12); k.cyl(0, 0, -0.35, 0.09, 0.35, 'z', 0.07, 10); }, part(k) { k.paint([0.6, 0.06, 0.03], S.PAINT, 0.5).ring(0, 0, 0.05, 0.36, 0.29, 0.07, 22); each(5, (i) => k.rod([0, 0, 0.08], [Math.cos(i * 1.257) * 0.31, Math.sin(i * 1.257) * 0.31, 0.08], 0.024, 6)); k.paint([1, 1, 1], S.GLOW, 0.5, 0.12).cyl(0, 0, 0.02, 0.06, 0.11, 'z', 0.06, 10); }, move: (m, d, q) => { m.rotation.z = -q * 4.7; } },
  breaker: { body(k) { k.paint([0.13, 0.15, 0.15], S.PAINT, 0.45).box(-0.32, -0.45, 0.64, 0.9, -0.2, 0); k.paint([0.3, 0.3, 0.27], S.STEEL, 0.6).box(-0.2, 0.1, 0.4, 0.2, 0, 0.02); k.paint(DARK, S.RUBBER).rod([-0.12, -0.45, -0.1], [-0.12, -1.3, -0.1], 0.03, 6).rod([0.1, -0.45, -0.1], [0.1, -1.3, -0.1], 0.03, 6); }, part(k) { k.paint(STEEL, S.STEEL, 0.8).box(-0.15, -0.3, 0.04, 0.32, 0.03, 0.08).box(0.11, -0.3, 0.04, 0.32, 0.03, 0.08); k.paint([1, 1, 1], S.GLOW, 0.5, 0.2).box(-0.18, -0.36, 0.36, 0.08, 0.03, 0.12); }, move: (m, d, q) => { m.scale.y = 1 - q * 1.9; } },
  panel: { body(k) { k.paint([0.1, 0.12, 0.125], S.PAINT, 0.5).box(-0.42, -0.4, 0.84, 0.72, -0.3, 0).box(-0.12, 0.32, 0.24, 0.6, -0.25, -0.1); k.paint([0.3, 0.3, 0.28], S.SMOOTH, 0.5); each(8, (i) => k.box(-0.34 + (i % 4) * 0.18, 0.1 + (i >> 2) * 0.1, 0.12, 0.06, 0, 0.03)); }, part(k) { k.paint([1, 1, 1], S.SCREEN, 0.9, 0.7, 0.75).box(-0.34, -0.33, 0.68, 0.38, 0, 0.01); } },
  radio: { body(k) { k.paint([0.12, 0.13, 0.1], S.PAINT, 0.4).box(-0.36, -0.28, 0.72, 0.56, -0.3, 0); k.paint(DARK, S.CLOTH).box(-0.3, -0.2, 0.3, 0.38, 0, 0.01); k.paint(DARK, S.RUBBER).cable([0.28, 0.2, 0], [0.42, -0.15, 0.05], 0.018, 0.3); k.paint(DARK, S.STEEL).rod([-0.3, -0.28, -0.15], [-0.36, -1, -0.15], 0.01, 4); }, part(k) { k.paint([1, 1, 1], S.GLOW, 0.5, 0.25).box(0.06, -0.2, 0.24, 0.12, 0, 0.012).cyl(0.12, 0.08, 0, 0.05, 0.04, 'z', 0.04, 10); } },
  alarm: { body(k) { k.paint(RED, S.PAINT, 0.5).box(-0.25, -0.25, 0.5, 0.5, -0.12, 0); k.paint([0.6, 0.6, 0.55], S.PAINT, 0.5).ring(0, 0, 0, 0.18, 0.13, 0.04, 18); }, part(k) { k.paint([1, 1, 1], S.GLOW, 0.5, 0.3).cyl(0, 0, 0.01, 0.11, 0.05, 'z', 0.1, 16); } },
};
const STATE = { lever: [[1, 0.6, 0.12], [0.2, 1, 0.5]], valve: [[1, 0.6, 0.12], [0.2, 1, 0.5]], breaker: [[1, 0.6, 0.12], [1, 0.12, 0.05]], panel: [[1, 0.62, 0.2], [0.25, 1, 0.55]], radio: [[1, 0.62, 0.22], [0.4, 1, 0.6]], alarm: [[1, 0.12, 0.06], [1, 0.12, 0.06]] };

export class Devices {
  constructor(sim, mats, staticKit, sheet, clearColor = CLEAR) {
    this.group = new THREE.Group(); this.sim = sim; this.items = sim.devices.map((d) => {
      if (d.type === 'touch') return null; // a place to reach for, with nothing built there
      const def = DEVICES[d.type] || DEVICES.panel, floor = d.type === 'panel';
      staticKit.at(d.x, d.y, Z, (k) => { k.paint([0.09, 0.1, 0.1], S.PAINT, 0.35).box(-0.16, -0.14, 0.32, 0.28, -1.9, floor ? -0.25 : -0.12); def.body(k); if (d.clear) k.paint(clearColor[d.clear] || clearColor.white, S.PAINT, 0.5).box(-0.36, -0.5, 0.72, 0.07, -0.2, 0.02); if (d.label) { const t = sheet.text(d.label), h = Math.min(0.17, 1.6 / t.k); k.paint([0.75, 0.72, 0.6], S.TEXT).print((-h * t.k) / 2, -0.62 - h, h * t.k, h, 0.02, t.uv); } });
      const kit = new Kit(); def.part(kit); const mesh = new THREE.Mesh(kit.geometry(), mats.glowing()); mesh.position.set(d.x, -d.y, Z); this.group.add(mesh);
      return { mesh, def, k: d.state };
    });
  }
  frame(shared, dt) {
    const t = this.sim.t;
    this.sim.devices.forEach((d, i) => {
      const it = this.items[i]; if (!it) return;
      it.k += ((d.state ? 1 : 0) - it.k) * Math.min(1, dt * 9); it.def.move?.(it.mesh, d, it.k);
      const c = (STATE[d.type] || STATE.panel)[d.state ? 1 : 0], spent = !d.enabled || (d.once && d.used), k = spent ? 0.12 : d.type === 'alarm' ? (this.sim.alarm ? 1 + Math.sin(t * 9) : 0.35) : 0.75 + 0.25 * Math.sin(t * 2.6 + i);
      it.mesh.material.uniforms.uGlow.value.set(c[0] * k, c[1] * k, c[2] * k);
      if (!spent) shared.addLight({ x: d.x, y: d.y - 0.15, color: c, r: 2.1, intensity: 0.42 * k, shadow: true, key: 'dev' + i, bodies: false, soft: 0.3 });
    });
  }
}

// ---------- steam, flame, sparks ----------

const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
const JET_FRAG = LIGHT_GLSL + NOISE_GLSL + /* glsl */ `
uniform float uTime, uOn, uKind, uLen; varying vec2 vQ; varying vec3 vW;
void main() {
  float along = vQ.y, side = vQ.x, t = uTime * (uKind > 0.5 ? 3.4 : 2.2), reach = uOn;
  vec2 p = vec2(side * 2.2, along * uLen * 0.9 - t * 2.0); float n = fbm(p + fbm(p * 1.7 + 3.0) * 0.9);
  float wide = uKind > 0.5 ? mix(0.22, 0.75, along) * (1.0 - along * 0.35) : mix(0.13, 0.95, pow(along, 0.8));
  float body = smoothstep(wide, wide * 0.25, abs(side) + (n - 0.5) * 0.5 * along) * smoothstep(1.0, 0.45, along + (n - 0.5) * 0.7 + (1.0 - reach)) * smoothstep(0.0, 0.02, along);
  if (uKind > 0.5) {
    float heat = clamp(body * (1.25 - along * 0.8) + (n - 0.45) * 0.6 * body, 0.0, 1.0);
    vec3 c = mix(vec3(1.4, 0.16, 0.02), vec3(3.4, 1.5, 0.3), smoothstep(0.35, 0.85, heat)); c = mix(vec3(0.35, 0.6, 2.4), c, smoothstep(0.0, 0.16, along));
    gl_FragColor = vec4(c * body * heat * 2.0, body * 0.35);
  } else {
    vec3 l = lightAt(vec2(vW.x, -vW.y)); float a = body * (0.25 + n * 0.75) * mix(0.8, 0.35, along);
    gl_FragColor = vec4((l * 1.1 + vec3(0.035, 0.042, 0.05)) * a, a * 0.75);
  }
}`;
export class Hazards {
  constructor(sim, mats, staticKit) {
    this.group = new THREE.Group(); this.sim = sim;
    this.items = sim.hazards.map((z) => {
      const [dx, dy] = DIRS[z.dir] || DIRS.up, rot = Math.atan2(dx, dy);
      staticKit.at(z.x, z.y, -0.3, (k) => { k.paint([0.3, 0.16, 0.08], S.RUST).cyl(0, 0.05, 0, 0.13, 0.4, 'y', 0.17, 12).cyl(0, 0.3, 0, 0.22, 0.09, 'y', 0.22, 12); k.paint(DARK, S.STEEL).cyl(0, 0.0, 0, 0.09, 0.08, 'y', 0.12, 10); k.paint([0.55, 0.36, 0.03], S.PAINT).cyl(0, 0.16, 0, 0.175, 0.07, 'y', 0.18, 12); }, Math.atan2(dx, dy));
      if (z.type === 'spark') return { spark: true, on: 0 };
      const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.translate(0, 0.5, 0);
      const own = { uOn: { value: 0 }, uKind: { value: z.type === 'flame' ? 1 : 0 }, uLen: { value: z.len } };
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...mats.uniforms, ...own }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 vQ; varying vec3 vW; void main() { vQ = vec2(position.x * 2.0, position.y); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: JET_FRAG }));
      m.position.set(z.x, -z.y, 0.15); m.rotation.z = -rot; m.scale.set(1.9, z.len * 1.12, 1); m.renderOrder = 5; this.group.add(m);
      return { m, own, dx, dy, on: 0 };
    });
  }
  frame(shared, dt) {
    const t = this.sim.t;
    this.sim.hazards.forEach((z, i) => {
      const it = this.items[i]; if (!it) return;
      it.on += ((z.active ? 1 : 0) - it.on) * Math.min(1, dt * (z.active ? 9 : 4));
      if (it.spark) { if (z.active && Math.sin(t * 61 + i) * Math.sin(t * 37) > 0.25) shared.addLight({ x: z.x, y: z.y, color: [0.6, 0.8, 1], r: 6, intensity: 2.4, shadow: true, key: 'haz' + i }); return; }
      it.m.visible = it.on > 0.02; it.own.uOn.value = it.on;
      if (z.type === 'flame' && it.on > 0.05) shared.addLight({ x: z.x + it.dx * z.len * 0.45, y: z.y - it.dy * z.len * 0.45, color: [1, 0.42, 0.1], r: 5 + z.len, intensity: it.on * (2 + 0.5 * Math.sin(t * 31) * Math.sin(t * 17)), shadow: true, key: 'haz' + i });
    });
  }
}

// ---------- lifts and hooks, nests, the way out ----------

const plate = (k, w, h, y, theme) => k.paint([0.2, 0.2, 0.19], S.TREAD, 0.5).box(-w / 2, y, w, 0.14, -2.3, 0.75).paint(theme.trim, S.PAINT, 0.45).box(-w / 2, y + 0.06, w, Math.max(0.2, Math.min(h, 0.5)), -2.2, 0.7);
const MOVERS = {
  lift(k, w, h, theme) { plate(k, w, h, -h / 2, theme); if (h > 0.8) k.paint(theme.rib, S.PAINT, 0.4).box(-w / 2 + 0.1, -h / 2 + 0.5, w - 0.2, h - 0.5, -2, 0.6); },
  // Something heavy in slings under a hook.
  load(k, w, h) { k.paint([0.3, 0.27, 0.2], S.CORR, 0.35, 0, 0.3).box(-w / 2 + 0.06, -h / 2 + 0.1, w - 0.12, h - 0.2, -1.7, 0.6); k.paint([0.36, 0.24, 0.04], S.PAINT, 0.4, 0, 0.8); for (const y of [-h / 2, h / 2 - 0.16]) k.box(-w / 2, y, w, 0.16, -1.78, 0.68); for (const x of [-w / 2, w / 2 - 0.16]) k.box(x, -h / 2, 0.16, h, -1.78, 0.68); k.paint(DARK, S.STEEL, 0.5); for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-1.6, 0.5]) k.rod([x, -h / 2, z], [0, -h / 2 - 1.5, -0.5], 0.03, 5); k.paint([0.45, 0.3, 0.03], S.PAINT, 0.4).box(-0.22, -h / 2 - 2.05, 0.44, 0.5, -0.72, -0.28); },
  // A crown with its rings, on a rod that comes up out of the crankcase.
  piston(k, w, h, theme) {
    k.paint([0.42, 0.41, 0.38], S.STEEL, 0.85).box(-w / 2, -h / 2, w, h * 0.3, -2.4, 0.72); k.paint([0.5, 0.49, 0.45], S.STEEL, 0.9); each(3, (i) => k.box(-w / 2 - 0.02, -h / 2 + 0.16 + i * h * 0.11, w + 0.04, h * 0.05, -2.42, 0.76)); k.paint([0.17, 0.08, 0.05], S.PAINT, 0.4).box(-w / 2 + 0.08, -h / 2 + h * 0.46, w - 0.16, h * 0.54, -2.3, 0.66);
    k.paint([0.3, 0.29, 0.27], S.STEEL, 0.7).cyl(0, h * 0.12, 0.66, h * 0.17, 0.12, 'z', h * 0.17, 20).cyl(-w * 0.32, h * 0.12, 0.66, 0.1, 0.08, 'z').cyl(w * 0.32, h * 0.12, 0.66, 0.1, 0.08, 'z'); k.paint([0.34, 0.33, 0.3], S.STEEL, 0.75).slab([[-0.34, h / 2], [0.34, h / 2], [0.55, h / 2 + 9], [-0.55, h / 2 + 9]], -1.1, -0.2); k.paint(theme.trim, S.PAINT).box(-w / 2 + 0.08, h / 2 - 0.12, w - 0.16, 0.1, 0.64, 0.68);
  },
  // The open cage that takes divers down.
  stage(k, w, h, theme) { plate(k, w, h, -h / 2, theme); k.paint([0.42, 0.3, 0.05], S.PAINT, 0.45); for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-1.9, 0.55]) k.rod([x, -h / 2, z], [x, -h / 2 - 2.7, z], 0.045, 7); for (const y of [0.95, 2.7]) { k.rod([-w / 2 + 0.08, -h / 2 - y, -1.9], [w / 2 - 0.08, -h / 2 - y, -1.9], 0.035, 6); for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) k.rod([x, -h / 2 - y, -1.9], [x, -h / 2 - y, 0.55], 0.035, 6); } k.rod([-w / 2 + 0.08, -h / 2 - 2.7, 0.55], [w / 2 - 0.08, -h / 2 - 2.7, 0.55], 0.035, 6); },
};
MOVERS.hook = MOVERS.load;
const ROPES = { load: 2.05, hook: 2.05, stage: 2.7, piston: null }; // height of the cable's end above the box; null = no cable

export class Movers {
  constructor(sim, mats, prints, theme) {
    this.group = new THREE.Group(); this.sim = sim;
    this.items = sim.movers.map((m) => {
      const kit = new Kit(), { w, h } = m, s = prints.stripes.uv; (MOVERS[m.kind] || MOVERS.lift)(kit, w, h, theme);
      if (m.kind !== 'load' && m.kind !== 'hook') { kit.paint([0.6, 0.6, 0.6], S.TEXT); const n = Math.max(1, Math.round(w / 2)); each(n, (i) => kit.print(-w / 2 + (i * w) / n, m.kind === 'piston' ? h / 2 - 0.32 : -h / 2 + 0.12, w / n, 0.16, 0.71, s)); }
      const mesh = new THREE.Mesh(kit.geometry(), mats.uber), top = Math.min(m.a.y, m.b?.y ?? m.a.y), roof = up(sim, m.x, top), up0 = ROPES[m.kind] === undefined ? 0 : ROPES[m.kind]; this.group.add(mesh);
      if (up0 === null) return { mesh };
      const c = new Kit(); c.paint([0.12, 0.12, 0.12], S.STEEL, 0.6); if (up0 === 2.05) for (const x of [-0.07, 0.07]) c.rod([x, 0, -0.5], [x, -1, -0.5], 0.022, 5); else for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-1.9, 0.2]) c.rod([x, 0, z], [x, -1, z], 0.022, 5);
      const cable = new THREE.Mesh(c.geometry(), mats.uber); this.group.add(cable);
      return { mesh, cable, up0, roof: roof < 40 ? top - roof : top - 30 };
    });
  }
  frame() {
    this.sim.movers.forEach((m, i) => {
      const it = this.items[i]; if (!it) return;
      it.mesh.position.set(m.x, -m.y, 0); if (!it.cable) return;
      const y = m.y - m.h / 2 - it.up0; it.cable.position.set(m.x, -y, 0); it.cable.scale.y = Math.max(0.05, y - it.roof);
    });
  }
}

export class Nests {
  constructor(sim, mats, rng) {
    this.group = new THREE.Group(); this.sim = sim; this.mats = mats;
    this.items = sim.nests.map((n) => {
      const kit = new Kit(); let down = 0; while (down < 4 && !sim.grid.stands(Math.floor(n.x), Math.floor(n.y + down))) down += 0.25;
      const base = Math.floor(n.y + down) - n.y; each(16, (i) => { const a = i * 2.4, r = 0.18 + 0.075 * i, s = 0.42 - i * 0.017; kit.paint(i % 3 ? [0.06, 0.5, 0.75] : [0.3, 0.2, 0.85], S.FLESH, 0.9, 0.24, rng()).ball(Math.cos(a) * r, base - s * 0.45 - Math.max(0, 0.9 - r) * 0.55, -1 + Math.sin(a) * 0.7, s, s * (0.75 + rng() * 0.5), s, false, 12); });
      each(11, (i) => { let p = [(rng() - 0.5) * 0.8, base - 0.3, -1.2 + rng()]; const a = i < 6 ? (i % 2 ? 0 : Math.PI) : -Math.PI * (0.2 + 0.6 * rng()), n2 = 7; each(n2, (j) => { const q = [p[0] + Math.cos(a) * 0.36 + (rng() - 0.5) * 0.2, Math.min(base - 0.03, p[1] + Math.sin(a) * 0.36 + (i < 6 ? 0.1 : 0) + (rng() - 0.5) * 0.16), p[2] - 0.12]; kit.paint([0.05, 0.42, 0.65], S.FLESH, 0.9, 0.2, rng()).rod(p, q, 0.075 * (1 - j / (n2 + 1)), 6); p = q; }); });
      each(5, () => kit.paint([0.55, 0.95, 1], S.GLOW, 0.5, 0.5).ball((rng() - 0.5) * 0.9, base - 0.35 - rng() * 0.7, -0.7 + rng() * 0.5, 0.045));
      const m = new THREE.Mesh(kit.geometry(), mats.glowing()); m.position.set(n.x, -n.y, 0); this.group.add(m); return m;
    });
  }
  frame() {
    const t = this.sim.t, u = this.mats.own.uNests.value;
    this.sim.nests.forEach((n, i) => { const k = 0.1 + 0.9 * n.awake, b = k * (0.85 + 0.2 * Math.sin(t * 1.4)); this.items[i]?.material.uniforms.uGlow.value.set(b, b, b); });
    // The shader knows the eight nearest awake nests.
    const cr = this.sim.camera, near = this.sim.nests.filter((n) => n.awake > 0.01).sort((a, b) => Math.hypot(a.x - cr.x, a.y - cr.y) - Math.hypot(b.x - cr.x, b.y - cr.y));
    for (let i = 0; i < 8; i++) { const n = near[i]; u[i].set(n?.x || 0, n?.y || 0, n?.awake || 0, 0); }
  }
}

export class Exits {
  constructor(sim, mats) {
    this.group = new THREE.Group(); this.zones = sim.zones.filter((z) => z.type === 'exit'); this.sim = sim;
    for (const z of this.zones) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z.w + 1.4, z.h + 1.4), new THREE.ShaderMaterial({ uniforms: { uTime: mats.uniforms.uTime, uSize: { value: new THREE.Vector2(z.w + 1.4, z.h + 1.4) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: NOISE_GLSL + 'uniform float uTime; uniform vec2 uSize; varying vec2 vQ; void main() { vec2 p = vQ * uSize, e = min(p, uSize - p); float edge = smoothstep(0.0, 0.9, min(e.x, e.y)), n = fbm(p * vec2(1.3, 0.5) + vec2(0.0, -uTime * 0.5)), k = smoothstep(0.42, 0.8, n); vec2 m = vec2(p.x * 6.0, p.y * 3.0 - uTime * 1.6), id = floor(m); float mote = step(0.93, hash2(id)) * smoothstep(0.3, 0.05, length(fract(m) - 0.5)); gl_FragColor = vec4(vec3(0.16, 0.62, 0.8) * edge * (k * 0.4 + 0.05) + vec3(0.5, 0.95, 1.0) * mote * edge * 0.8, 1.0); }' }));
      m.position.set(z.x, -z.y, 0.2); m.renderOrder = 4; this.group.add(m);
    }
  }
  frame(shared) { this.zones.forEach((z, i) => shared.addLight({ x: z.x, y: z.y, color: [0.3, 0.85, 1], r: 4 + Math.max(z.w, z.h) * 0.6, intensity: 0.7 + 0.15 * Math.sin(this.sim.t * 1.8), key: 'exit' + i, soft: 0.6 })); }
}
