import * as THREE from '../../vendor/three.module.min.js';
import { BACK } from '../config.js';
import { LIGHT_GLSL, NOISE_GLSL } from './glsl.js';
import { INFO_GLSL } from './materials.js';
import { rainCells } from './info.js';

// What lies behind open cells: a storm at night over the sea, or black water with something shining far below.
const BACK_FRAG = NOISE_GLSL + /* glsl */ `
uniform float uTime, uFlash, uHorizon, uDeep, uRoll; uniform vec2 uBolt; uniform vec4 uView; varying vec2 vUv;
// Straight pieces at three scales: distance to a forked line.
float jag(float y, float seed) { float i = floor(y); return mix(hash1(i + seed), hash1(i + 1.0 + seed), fract(y)) - 0.5; }
float bolt(vec2 p, float seed) { float x = jag(p.y * 7.0, seed) * 0.26 + jag(p.y * 23.0, seed + 9.0) * 0.07 + jag(p.y * 61.0, seed + 5.0) * 0.025, side = x + (0.42 - p.y) * (0.5 + jag(p.y * 19.0, seed + 31.0) * 0.4); return min(abs(p.x - x), p.y < 0.42 && p.y > 0.12 ? abs(p.x - side) * 1.8 : 9.0) ; }
vec3 storm(vec2 p, vec2 s) {
  float hy = uHorizon + p.x * uRoll, up = hy - p.y; vec3 c;
  if (up > 0.0) {
    vec2 q = vec2((p.x + uView.x * 0.012) * 1.7, up * 3.2); float wind = uTime * 0.035;
    float a = fbm(q + vec2(wind, 0.0)), b = fbm(q * 2.1 + vec2(wind * 2.6, a * 1.4)), cloud = smoothstep(0.25, 0.85, a * 0.6 + b * 0.55);
    c = mix(vec3(0.016, 0.026, 0.039), vec3(0.004, 0.006, 0.011), smoothstep(0.0, 0.7, up)); c *= 0.3 + 1.5 * cloud; c += vec3(0.028, 0.042, 0.052) * exp(-up * 9.0) * 0.6;
    vec2 m = p - vec2(0.42 - uView.x * 0.0015, hy - 0.62); c += vec3(0.075, 0.10, 0.115) * exp(-dot(m, m) * 26.0) * (0.1 + 1.1 * (1.0 - cloud));
    float near = exp(-pow(abs(p.x - uBolt.x) * 1.7, 1.5)); c += uFlash * vec3(0.34, 0.43, 0.6) * (0.10 + near * (0.2 + 1.1 * b * b)) * (0.5 + cloud);
    float line = bolt(vec2(p.x - uBolt.x, up), uBolt.y); c += uFlash * uFlash * vec3(2.2, 2.6, 3.4) * (smoothstep(0.0055, 0.0008, line) * 2.0 + 0.16 * smoothstep(0.07, 0.0, line)) * smoothstep(0.75, 0.6, up);
    float curtain = vnoise(vec2(p.x * 7.0 - up * 2.2 + uTime * 0.2, 1.0)); c = mix(c, vec3(0.015, 0.022, 0.030) + uFlash * 0.12, smoothstep(0.5, 0.9, curtain) * 0.35 * smoothstep(0.7, 0.0, up));
  } else {
    float d = -up + 0.004, z = 0.11 / d; vec2 q = vec2((p.x) * z + uView.x * 0.02, z * 1.5 + uTime * 0.35); q.x += uTime * 0.12;
    float swell = sin(q.y * 1.6 + vnoise(q * 0.7) * 4.0 + uTime * 0.5), a = fbm(q * vec2(1.0, 2.0)), b = vnoise(q * vec2(6.0, 13.0)), crest = smoothstep(0.62, 0.85, a + swell * 0.14 + b * 0.10);
    c = mix(vec3(0.006, 0.013, 0.019), vec3(0.028, 0.045, 0.056), smoothstep(0.3, 0.8, a + swell * 0.15)); c += vec3(0.09, 0.12, 0.13) * crest * smoothstep(0.0, 0.06, d) * 0.8;
    c = mix(vec3(0.028, 0.040, 0.050), c, smoothstep(0.0, 0.07, d)); c += uFlash * vec3(0.22, 0.28, 0.36) * (0.25 + b * a) * exp(-abs(p.x - uBolt.x) * 1.2);
  }
  return c * mix(0.62, 1.2, min(1.0, uFlash)); // a black night, until it is not
}
vec3 deep(vec2 p) {
  float y = p.y - uHorizon; vec2 w = p + uView.xy * 0.01;
  float rays = 0.0; for (int i = 0; i < 3; i++) { float k = float(i); rays += pow(vnoise(vec2((p.x + 0.35 * sin(k * 2.0)) / (1.7 - y) * (5.0 + k * 5.0) + uTime * 0.05 * (k - 1.0), k * 7.0 + uTime * 0.07)), 3.0); }
  float low = smoothstep(-0.9, 0.7, y); vec3 c = mix(vec3(0.004, 0.008, 0.014), vec3(0.012, 0.085, 0.12), low * low); c += vec3(0.02, 0.22, 0.30) * rays * low * low * 0.55; c += vec3(0.10, 0.05, 0.22) * smoothstep(0.2, 0.9, y) * fbm(w * 3.0 + uTime * 0.03) * 0.8;
  for (int i = 0; i < 3; i++) { float s = 7.0 + float(i) * 6.0; vec2 q = (p + uView.xy * 0.008 * (3.0 - float(i))) * s + vec2(uTime * 0.03, -uTime * 0.05 * float(i + 1)), id = floor(q); float h = hash2(id + float(i) * 17.0), k = smoothstep(0.05, 0.0, length(fract(q) - 0.5 - 0.3 * vec2(h - 0.5, hash2(id) - 0.5))); c += vec3(0.25, 0.75, 0.95) * k * step(0.84, h) * (0.35 + 0.65 * sin(uTime * (0.6 + h) + h * 40.0)) * (0.10 + low * 0.5); }
  return c;
}
void main() {
  vec2 p = vec2((vUv.x - 0.5) * uView.z / uView.w, 0.5 - vUv.y);
  gl_FragColor = vec4(uDeep > 0.5 ? deep(p) : storm(p, vUv), 1.0);
}`;

// Streaks in front of everything under the open sky, and small crowns where they hit steel.
const RAIN_FRAG = LIGHT_GLSL + NOISE_GLSL + INFO_GLSL + /* glsl */ `
uniform float uTime, uFlash, uRain, uCheap; uniform vec4 uView; uniform vec2 uResolution; varying vec2 vW;
float layer(vec2 w, float s, float speed, float seed) { vec2 q = vec2(w.x + w.y * 0.23, w.y) * vec2(4.6, 0.42) * s; q.y -= uTime * speed; float col = floor(q.x), r = hash1(col + seed); q.y += r * 19.0; float cell = floor(q.y), h = hash2(vec2(col, cell) + seed), px = uView.z / uResolution.x * 4.6 * s, wide = 0.035 + 0.02 / s; vec2 f = fract(q);
  // Never thinner than a pixel, only fainter: thin slanted lines would break into dots.
  return step(1.0 - 0.6 * uRain, h) * smoothstep(wide + px, 0.0, abs(f.x - 0.3 - 0.4 * r)) * wide / (wide + px * 0.5) * smoothstep(0.0, 0.25, f.y) * smoothstep(0.62, 0.3, f.y); }
void main() {
  vec4 info = infoAt(vW); if (info.a < 0.02) discard;
  float k = layer(vW, 1.0, 5.5, 1.0) * 0.8 + layer(vW + 3.0, 1.7, 8.0, 7.0) * 0.5; if (uCheap < 0.5) k += layer(vW + 9.0, 2.6, 11.0, 13.0) * 0.35;
  float under = infoAt(vW + vec2(0.0, 0.16)).r, crown = step(under, 0.0) * step(0.0, info.r) * step(0.82, hash2(floor(vec2(vW.x * 9.0, uTime * 13.0)))) * smoothstep(0.5, 0.1, length(fract(vec2(vW.x * 9.0, vW.y * 9.0)) - 0.5));
  vec3 l = lightAt(vW) + uFlash * vec3(0.12, 0.15, 0.2); l = min(l, vec3(1.1)); l *= 0.22 + 0.75 * l; // it shows where there is light, and is only a movement where there is none
  gl_FragColor = vec4(l * (k * 0.62 + crown * 1.4) * smoothstep(0.0, 0.6, info.a), 1.0);
}`;

export class Sky {
  constructor(sim, theme, mats, look) {
    const has = sim.grid.back.some((b, i) => b === BACK.SKY && sim.grid.tiles[i] !== 1), deep = theme.outside === 'deep';
    this.sim = sim; this.flash = 0; this.bolt = 0; this.open = has && !deep; this.level = sim.grid.h; this.horizonY = look.horizon ?? sim.grid.h - 6;
    this.u = { uFlash: mats.own.uFlash, uHorizon: { value: 0.2 }, uDeep: { value: deep ? 1 : 0 }, uRoll: { value: 0 }, uBolt: { value: new THREE.Vector2(0.2, 3) }, uRain: { value: look.rain ?? (sim.level.theme === 'weather' ? 1 : 0.5) } };
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.back = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: { ...mats.uniforms, ...this.u }, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.99999, 1.0); }', fragmentShader: BACK_FRAG }));
    this.back.frustumCulled = false; this.back.renderOrder = 4; this.back.visible = has;
    this.front = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { ...mats.uniforms, ...this.u }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'uniform vec4 uView; varying vec2 vW; void main() { vec2 p = uView.xy + position.xy * uView.zw * 1.06; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, -p.y, 0.75, 1.0); }', fragmentShader: RAIN_FRAG }));
    this.front.frustumCulled = false; this.front.renderOrder = 7; this.front.visible = this.open && this.u.uRain.value > 0;
    if (this.open) { const cells = rainCells(sim.grid); this.columns = []; for (let c = 0; c < sim.grid.w; c++) if (cells[c] || cells[sim.grid.w + c] || cells[2 * sim.grid.w + c]) this.columns.push(c + 0.5); }
  }
  frame(sim, events, dt, view, shared) {
    const soft = shared.opts.flash === false, t = sim.t;
    for (const e of events) if (e.type === 'thunder') { this.flash = 1; this.age = 0; this.u.uBolt.value.set(Math.sin(t * 7) * 0.32 * Math.min(1.8, view.w / view.h), t % 50); }
    this.age = (this.age || 0) + dt; this.flash = Math.max(0, this.flash - dt * (soft ? 0.8 : 1.5));
    const a = this.age, k = soft ? this.flash * 0.2 : this.flash <= 0 ? 0 : a < 0.07 ? 1 : a < 0.12 ? 0.2 : a < 0.24 ? 0.95 : 0.6 * Math.exp((0.24 - a) * 3.5); // strikes, blinks, strikes again and sinks away
    this.u.uFlash.value = Math.max(0, k); this.u.uHorizon.value = Math.max(-0.42, Math.min(0.42, ((this.horizonY - view.y) / (view.h / view.scale)) * 0.4)); this.u.uRoll.value = Math.sin(t * 0.43) * 0.035;
    if (!this.columns?.length) return;
    // The night sky itself: a faint cold light from above, and the lightning, with real shadows.
    let x = this.columns[0]; for (const c of this.columns) if (Math.abs(c - view.x) < Math.abs(x - view.x)) x = c;
    shared.addLight({ x: x + 0.01, y: 3.5, z: 5, color: [0.42, 0.6, 0.85], r: 26 + view.y * 1.6, intensity: 0.32, soft: 2.2, key: 'sky' + x, bodies: false });
    if (k > 0.02) shared.addLight({ x: x + 0.01, y: 3.5, z: 6, color: [0.7, 0.82, 1], r: 60 + view.y, intensity: 5 * k, soft: 0.4, key: 'bolt' + x });
  }
}
