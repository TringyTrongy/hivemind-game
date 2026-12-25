import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL, NOISE_GLSL, SCENE_GLSL } from './glsl.js';

export const POOLS = 8, COLS = 256;

// uPools = x0, level, x1, y1. Shared by the surface below and by post.js, which draws the body of the water.
export const POOL_GLSL = /* glsl */ `
uniform vec4 uPools[${POOLS}]; uniform int uPoolCount; uniform sampler2D uWaves;
float waveAt(int i, float x) { vec4 p = uPools[i]; return texture2D(uWaves, vec2((x - p.x) / (p.z - p.x), (float(i) + 0.5) / ${POOLS}.0)).r; }
`;
const RIPPLE = 'float ripple(float x, float z, float t) { return 0.022 * sin(x * 1.7 + t * 1.3 + z) + 0.013 * sin(x * 3.9 - t * 1.9 + z * 2.0) + 0.008 * sin(x * 8.3 + t * 3.1 - z * 3.0); }';

// A row of springs per pool carries splashes along the surface.
export class Water {
  constructor(sim, mats, shared) {
    this.group = new THREE.Group(); this.sim = sim; this.data = new Uint16Array(COLS * POOLS); this.shared = shared;
    this.tex = new THREE.DataTexture(this.data, COLS, POOLS, THREE.RedFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    this.pools = sim.waters.slice(0, POOLS).map((w) => ({ h: new Float32Array(COLS), v: new Float32Array(COLS), seen: new Map() }));
    const u = shared.uniforms; u.uPools ||= { value: Array.from({ length: POOLS }, () => new THREE.Vector4()) }; u.uPoolCount ||= { value: 0 }; u.uWaves ||= { value: null }; u.uChurn ||= { value: new Float32Array(POOLS) }; u.uChurn.value.fill(0);
    u.uWaves.value = this.tex; u.uPoolCount.value = this.pools.length;
    sim.waters.slice(0, POOLS).forEach((w, i) => {
      const n = Math.min(480, Math.ceil((w.x1 - w.x0) * 3)), g = new THREE.PlaneGeometry(1, 1, n, 1);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...mats.uniforms, ...u, uIndex: { value: i } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: POOL_GLSL + RIPPLE + /* glsl */ `uniform int uIndex; uniform float uTime; varying vec3 vP; varying float vSlope;
        void main() { vec4 q = uPools[uIndex]; float x = mix(q.x, q.z, uv.x), z = mix(-2.6, 0.885, 1.0 - uv.y), y = waveAt(uIndex, x) + ripple(x, z, uTime); vSlope = (waveAt(uIndex, x + 0.1) + ripple(x + 0.1, z, uTime) - y) * 10.0; vP = vec3(x, -q.y + y, z); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
        fragmentShader: LIGHT_GLSL + SCENE_GLSL + NOISE_GLSL + /* glsl */ `uniform float uTime, uCheap, uChurn[${POOLS}]; uniform int uIndex; uniform mat4 projectionMatrix; varying vec3 vP; varying float vSlope;
        void main() {
          vec2 w = vec2(vP.x, -vP.y); vec3 v = normalize(cameraPosition - vP); float a = vnoise(vP.xz * vec2(2.2, 3.4) + vec2(uTime * 0.5, uTime * 0.2)), b = vnoise(vP.xz * vec2(5.0, 9.0) - uTime * 0.7);
          vec3 n = normalize(vec3(-vSlope * 0.6 + (a - 0.5) * 0.35, 1.0, (b - 0.5) * 0.3)); float above = step(0.0, v.y); if (above < 0.5) n = -n;
          float f = 0.06 + 0.94 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0); vec3 r = reflect(-v, n); float t = (vP.z + 2.5) / max(-r.z, 0.05);
          vec3 hit = vP + r * min(t, 6.0); hit.y = vP.y + (hit.y - vP.y) * 3.0; vec4 q = projectionMatrix * viewMatrix * vec4(hit, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5 + n.xz * 0.02;
          vec3 l = texture2D(uLightColor, lightUv(w - vec2(0.0, 0.35 * (above * 2.0 - 1.0)))).rgb, d = texture2D(uLightDir, lightUv(w - vec2(0.0, 0.35))).rgb; vec3 h = normalize(normalize(d + vec3(0.0, 0.0, 1e-3)) + v);
          float glint = pow(max(dot(n, h), 0.0), 60.0) * 2.2 + pow(max(dot(n, h), 0.0), 9.0) * 0.12;
          vec3 c = sceneAt(uv) * f * 1.1 + l * glint + (l + uAmbient * 2.0) * vec3(0.012, 0.05, 0.055);
          c += uCheap * l * f * 0.14; float wild = uChurn[uIndex], froth = wild > 0.01 ? smoothstep(0.75 - 0.4 * wild, 1.0, a * 0.55 + b * 0.45 + 0.25 * vnoise(vP.xz * vec2(11.0, 15.0) + uTime * 3.0)) * wild : 0.0; c = mix(c, (l * 0.8 + 0.03) * vec3(0.85, 1.0, 1.0), froth);
          float alpha = mix(0.72, 0.5, above) + 0.2 * f + froth * 0.4; gl_FragColor = vec4(c, alpha);
        }`,
      }));
      m.frustumCulled = false; m.renderOrder = 1; this.group.add(m);
    });
  }

  push(i, x, power, wide = 3) {
    const w = this.sim.waters[i], p = this.pools[i], k = (x - w.x0) / (w.x1 - w.x0) * COLS, r = Math.max(1.2, wide * COLS / (w.x1 - w.x0) * 0.35);
    for (let c = Math.max(0, Math.floor(k - r * 2)); c <= Math.min(COLS - 1, k + r * 2); c++) p.v[c] += power * Math.exp(-(((c - k) / r) ** 2));
  }

  boil(i, w, churn, view) {
    const half = view.w / view.scale / 2, a = Math.max(w.x0, view.x - half), b = Math.min(w.x1, view.x + half); if (b <= a) return;
    for (let n = 0; n < 5; n++) { const x = a + Math.random() * (b - a); this.push(i, x, (Math.random() - 0.5) * 3.2 * churn, 1.5 + Math.random() * 2); if (this.fx && Math.random() < churn * 0.5) { this.fx.drops(x, w.level, 2, 4); if (Math.random() < 0.3) this.fx.smoke(x, w.level - 0.1, 1, 0.8, 0.5, [0.72, 0.84, 0.86], 0.18, 0.8, { grav: -0.5 }); } }
  }

  // Bodies that cross the surface push it; so do splash events.
  touch(events) {
    const { sim } = this;
    this.pools.forEach((p, i) => {
      const w = sim.waters[i], near = (x, y, pad) => x > w.x0 && x < w.x1 && Math.abs(y - w.level) < pad;
      for (const e of events) if (e.type === 'splash' && near(e.x, e.y, 2)) this.push(i, e.x, -2.2 * (e.power ?? 0.5) - 0.4);
      const cr = sim.creature; if (near(cr.x, cr.y, 0.9)) this.push(i, cr.x, -(cr.vy || 0) * 0.012 + Math.abs(cr.vx || 0) * 0.006 * Math.sin(sim.t * 17));
      for (const h of sim.humans) if (!h.gone && near(h.x, h.y - 0.8, 1)) this.push(i, h.x, Math.abs(h.vx || 0) * 0.014 * Math.sin(sim.t * 15) - (h.vy || 0) * 0.02, 1.6);
      for (const o of sim.props) if (!o.broken && near(o.x, o.y, 0.6)) this.push(i, o.x, -(o.vy || 0) * 0.02, 1.4);
    });
  }

  frame(sim, events, dt, view) {
    if (!this.pools.length) return;
    this.touch(events);
    const steps = Math.min(3, Math.max(1, Math.round(dt * 60))), u = this.shared.uniforms, half = THREE.DataUtils.toHalfFloat;
    this.pools.forEach((p, i) => {
      const w = sim.waters[i], rate = dt > 0 && p.level !== undefined ? Math.min(1, Math.abs(w.level - p.level) / dt * 1.6) : 0; p.level = w.level; p.churn = (p.churn || 0) + ((rate > 0.05 ? rate : 0) - (p.churn || 0)) * Math.min(1, dt * 2.5); u.uChurn.value[i] = p.churn;
      if (p.churn > 0.03) this.boil(i, w, p.churn, view); // water on the move is never flat
      const { h, v } = p, dx = (w.x1 - w.x0) / COLS, k = Math.min(0.24, 0.0016 / (dx * dx) * 2 + 0.02);
      for (let s = 0; s < steps; s++) { for (let c = 0; c < COLS; c++) { const l = h[Math.max(0, c - 1)], r = h[Math.min(COLS - 1, c + 1)]; v[c] = (v[c] + (l + r - 2 * h[c]) * k * 60 - h[c] * 0.5) * 0.975; } for (let c = 0; c < COLS; c++) h[c] = Math.max(-0.6, Math.min(0.6, h[c] + v[c] / 60)); }
      for (let c = 0; c < COLS; c++) this.data[i * COLS + c] = half(h[c]);
      u.uPools.value[i].set(w.x0, w.level, w.x1, w.y1); this.group.children[i].visible = Math.abs(w.level - view.y) < view.h / view.scale / 2 + 2 && w.level < w.y1 - 0.02;
    });
    this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); this.shared.uniforms.uPoolCount && (this.shared.uniforms.uPoolCount.value = 0); }
}
