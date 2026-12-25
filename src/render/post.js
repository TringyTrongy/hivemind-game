import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL, NOISE_GLSL, SCENE_GLSL } from './glsl.js';
import { INFO_GLSL } from './materials.js';
import { POOL_GLSL } from './water.js';
import { themeOf } from './themes.js';

const VERT = 'varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }';
const HUM_SPEED = 24, EXPOSURE = 1.3;

const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 o) { vec3 c = min(texture2D(uImage, vUv + o * uTexel).rgb, vec3(24.0)); if (!(c.r + c.g + c.b >= 0.0)) return vec3(0.0); if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= max(l - 0.55, 0.0) / (l + 0.6); } return c; }
void main() { gl_FragColor = vec4(s(vec2(0.0)) * 0.28 + (s(vec2(1.0, 1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, -1.0))) * 0.18, 1.0); }`;
const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel; uniform float uGain;
void main() { vec2 a = uTexel, b = vec2(uTexel.x, -uTexel.y); gl_FragColor = vec4((texture2D(uImage, vUv + a).rgb + texture2D(uImage, vUv - a).rgb + texture2D(uImage, vUv + b).rgb + texture2D(uImage, vUv - b).rgb) * 0.25 * uGain, 1.0); }`;

// Everything between linear light and the screen: water body, haze, glow, the hum, the look of a borrowed mind, film.
const FINAL = LIGHT_GLSL + SCENE_GLSL + NOISE_GLSL + INFO_GLSL + POOL_GLSL + /* glsl */ `
varying vec2 vUv; uniform sampler2D uImage, uBloom, uGrunge;
uniform vec4 uView, uHum; uniform vec3 uLift, uGain;
uniform float uTime, uHaze, uMind, uHurt, uFade, uSat, uCameraZ, uDim, uGrain, uAlarm, uExposure, uCheap; uniform vec2 uIris;
vec2 worldAt(vec2 uv, float z) { vec2 p = (uv - 0.5) * uView.zw * vec2(1.0, -1.0); return uView.xy + p * (uCameraZ - z) / uCameraZ; }
// A gentle toe keeps shapes in the dark. The brightest channel sets the curve, so that light keeps its colour and only the hottest cores go white.
vec3 curve(vec3 x) { return (x * (2.1 * x + 0.16)) / (x * (2.1 * x + 0.90) + 0.16); }
vec3 film(vec3 x) {
  x = max(x, 0.0); float m = max(x.r, max(x.g, x.b)), t = curve(vec3(m)).r; vec3 kept = x / max(m, 1e-5) * t;
  return clamp(mix(mix(kept, curve(x), 0.42), vec3(t), 0.62 * smoothstep(2.5, 16.0, m)), 0.0, 1.0);
}
void main() {
  vec2 q = vUv - 0.5; float asp = uView.z / uView.w, r2 = dot(q * vec2(asp, 1.0), q * vec2(asp, 1.0)); vec2 uv = vUv;
  if (uMind > 0.01) uv = 0.5 + q * (1.0 - uMind * (0.012 + 0.008 * sin(uTime * 1.5)) * r2 * 2.0 * (1.0 + 0.3 * sin(q.x * 6.0 + uTime)));
  vec2 w = worldAt(uv, 0.0), face = worldAt(uv, 0.88); float under = 0.0, fromTop = 0.0, edge = 0.0, thick = 0.0;
  float zed = sceneDepth(uv);
  for (int i = 0; i < ${8}; i++) {
    if (i >= uPoolCount) break; vec4 p = uPools[i]; if (face.x < p.x || face.x > p.z || face.y > p.w + 0.5) continue;
    float top = p.y - waveAt(i, face.x) - 0.022 * sin(face.x * 1.7 + uTime * 1.3 + 0.88) - 0.013 * sin(face.x * 3.9 - uTime * 1.9 + 1.76);
    float d = face.y - top; thick = zed - (uCameraZ - 0.88);
    if (thick > 0.03 && p.w > p.y) { edge = max(edge, smoothstep(0.045, 0.0, abs(d - 0.02))); if (d > 0.0) { under = 1.0; fromTop = d; } }
  }
  if (under > 0.5) { float k = min(thick, 1.5) * 0.0007; uv += k * vec2(sin(w.y * 3.1 + uTime * 1.7) + sin(w.y * 7.0 - uTime * 2.3) * 0.5, cos(w.x * 2.7 + uTime * 1.3)); }
  vec3 c = texture2D(uImage, uv).rgb; if (!(c.r + c.g + c.b >= 0.0)) c = vec3(0.0);  // one broken pixel must not spread
  if (uHurt > 0.02) { vec2 o = q * uHurt * 0.011 * (0.4 + r2); c.r = texture2D(uImage, uv + o).r; c.b = texture2D(uImage, uv - o).b; }
  vec3 bloom = texture2D(uBloom, uv).rgb;
  if (uMind > 0.01) c = mix(c, bloom * 1.6 + c * 0.35, uMind * smoothstep(0.22, 0.80, r2) * 0.7);
  vec4 info = infoAt(w); vec3 l = texture2D(uLightColor, lightUv(w)).rgb;
  float front = smoothstep(uCameraZ - 0.95, uCameraZ - 0.6, zed);                 // 0 on the cut steel, 1 in the rooms
  if (under > 0.5) {
    float t = clamp(thick, 0.0, 3.6) * 0.62 + 0.25; c *= exp(-t * vec3(0.55, 0.17, 0.15)); vec3 fog = (l * vec3(0.035, 0.13, 0.14) + vec3(0.0022, 0.0075, 0.0105)) * (1.0 - exp(-t * 0.55));
    float shaft = texture2D(uGrunge, vec2(w.x * 0.05 + w.y * 0.012 + uTime * 0.006, 0.3 + uTime * 0.004)).r; c += fog * (0.55 + 0.9 * smoothstep(0.35, 0.75, shaft)) * exp(-fromTop * 0.03);
  }
  c += edge * front * (l * vec3(0.5, 0.75, 0.75) + vec3(0.010, 0.022, 0.026));
  float swirl = uCheap > 0.5 ? 0.8 : texture2D(uGrunge, w * 0.045 + vec2(uTime * 0.008, uTime * 0.003)).r + texture2D(uGrunge, w * 0.11 - vec2(uTime * 0.013, -uTime * 0.004)).r * 0.6;
  c += l * uHaze * (0.010 + 0.050 * smoothstep(0.35, 1.25, swirl)) * mix(0.35, 1.0, front) * (1.0 - 0.4 * info.b * (1.0 - under));
  bloom /= 1.0 + 0.22 * max(bloom.r, max(bloom.g, bloom.b)); c += bloom * (0.55 + 0.25 * uMind);
  if (uHum.z < 5.0) {                                                               // the hum: a ring, then the shape of the ship
    float d = distance(w, uHum.xy), ring = uHum.z * ${HUM_SPEED}.0, since = uHum.z - d / ${HUM_SPEED}.0, live = smoothstep(4.6, 3.0, uHum.z) * step(0.0, since);
    float line = smoothstep(0.075, 0.0, abs(info.r)) * exp(-since * 0.9); vec3 cold = vec3(0.22, 0.75, 1.0);
    c += cold * (line * live * 0.9 + (smoothstep(1.4, 0.0, abs(ring - d)) * 0.10 + smoothstep(0.12, 0.0, abs(ring - d)) * 0.35) * smoothstep(34.0, 6.0, d) * step(uHum.z, 1.6));
  }
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(lum), c, uSat * (1.0 - 0.25 * uDim) * (1.0 - 0.25 * uMind)); c = c * uGain + uLift;
  c *= mix(vec3(1.0), vec3(1.16, 0.98, 0.78), uMind); c *= mix(vec3(1.0), vec3(0.72, 0.86, 1.02), uDim * 0.6);
  float vig = smoothstep(1.3, 0.2, r2 * (1.05 + uMind * 0.9 + uDim * 0.5)); c *= mix(0.42 - 0.08 * uMind, 1.0, vig); c += uHurt * vec3(0.013, 0.001, 0.0065) * smoothstep(0.3, 1.0, r2); c += uAlarm * vec3(0.010, 0.0005, 0.0) * smoothstep(0.25, 1.0, r2);
  c = film(c * uExposure); c = pow(c, vec3(1.0 / 2.2));
  float g = hash2(gl_FragCoord.xy + fract(uTime * 7.13) * 117.0) - 0.5; c += g * uGrain * (1.0 - 0.8 * min(lum, 1.0));
  if (uFade > 0.001) { float hole = distance(w, uIris) / max(uView.z * 0.7, 1.0); c *= 1.0 - smoothstep(0.0, 1.0, uFade * 1.9 - 1.0 + hole) * step(0.001, uFade); }
  gl_FragColor = vec4(c, 1.0);
}`;

// Edges of the finished picture, smoothed (a short FXAA).
const SMOOTH = /* glsl */ `
varying vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel;
float l(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 m = texture2D(uImage, vUv).rgb; float nw = l(texture2D(uImage, vUv + vec2(-1.0, 1.0) * uTexel).rgb), ne = l(texture2D(uImage, vUv + uTexel).rgb), sw = l(texture2D(uImage, vUv - uTexel).rgb), se = l(texture2D(uImage, vUv + vec2(1.0, -1.0) * uTexel).rgb), me = l(m);
  float lo = min(me, min(min(nw, ne), min(sw, se))), hi = max(me, max(max(nw, ne), max(sw, se))); if (hi - lo < max(0.03, hi * 0.11)) { gl_FragColor = vec4(m, 1.0); return; }
  vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); d.y = (nw + sw) - (ne + se); d.x = -((nw + ne) - (sw + se));
  float k = max((nw + ne + sw + se) * 0.03125, 0.0078), inv = 1.0 / (min(abs(d.x), abs(d.y)) + k); d = clamp(d * inv, -6.0, 6.0) * uTexel;
  vec3 a = 0.5 * (texture2D(uImage, vUv + d * (1.0 / 3.0 - 0.5)).rgb + texture2D(uImage, vUv + d * (2.0 / 3.0 - 0.5)).rgb), b = a * 0.5 + 0.25 * (texture2D(uImage, vUv - d * 0.5).rgb + texture2D(uImage, vUv + d * 0.5).rgb);
  float lb = l(b); gl_FragColor = vec4(lb < lo || lb > hi ? a : b, 1.0);
}`;

const SHAKES = { slam: (e) => 0.25 + 0.35 * (e.power ?? 0.5), explode: () => 1, door_break: () => 0.45, smash: () => 0.18, surge: () => 0.4, hurt: () => 0.45, shake: (e) => e.amount ?? 0.5, thunder: () => 0.12, throw: () => 0.25, eat: () => 0.5, shot: () => 0.2, feast: (e) => (e.start === false ? 0.3 : 0.7), knock: () => 0.1, shock: () => 0.2, death: () => 0.8 };
const CAPS = { hurt: 0.5, shot: 0.45, shock: 0.3 }; // what comes many times a second must not add up to an earthquake

export class Post {
  constructor(gl, shared, mats) {
    this.gl = gl; this.shared = shared; this.camera = new THREE.Camera(); this.shake = [0, 0]; this.trauma = 0; this.mind = this.hurt = this.dim = 0; this.fade = 1; this.mips = [];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0]), 3));
    const pass = (fragmentShader, uniforms, add) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NoBlending, transparent: !!add })), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return { s, u: uniforms }; };
    const v = (value) => ({ value }), u = shared.uniforms;
    u.uPools ||= v(Array.from({ length: 8 }, () => new THREE.Vector4())); u.uPoolCount ||= v(0); u.uWaves ||= v(null);
    this.down = pass(DOWN, { uImage: v(null), uTexel: v(new THREE.Vector2()), uFirst: v(0) });
    this.up = pass(UP, { uImage: v(null), uTexel: v(new THREE.Vector2()), uGain: v(1) }, true);
    this.final = pass(FINAL, { ...mats.uniforms, ...u, uImage: v(null), uBloom: v(null), uHum: v(new THREE.Vector4(0, 0, 99, 0)), uLift: v(new THREE.Vector3()), uGain: v(new THREE.Vector3(1, 1, 1)), uHaze: v(1), uMind: v(0), uHurt: v(0), uFade: v(0), uSat: v(1), uCameraZ: v(30), uDim: v(0), uGrain: v(0.028), uAlarm: v(0), uIris: v(new THREE.Vector2()), uExposure: v(1.3) });
    this.smooth = pass(SMOOTH, { uImage: v(null), uTexel: v(new THREE.Vector2()) });
  }

  resize(w, h) {
    for (const m of this.mips) m.dispose(); this.ldr?.dispose(); this.mips = [];
    const n = [3, 4, 5, 5][this.shared.quality], first = this.shared.quality ? 2 : 4;
    for (let i = 0; i < n; i++) { const k = first << i; this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); }
    this.ldr = this.shared.quality ? new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) : null;
    this.smooth.u.uTexel.value.set(1 / w, 1 / h);
  }
  setLevel(sim) {
    const t = themeOf(sim.level), f = this.final.u; f.uHaze.value = sim.level.look?.haze ?? t.haze; f.uLift.value.set(...t.grade.lift); f.uGain.value.set(...t.grade.gain); this.sat = t.grade.sat; this.fade = 1; this.mind = this.trauma = this.feast = 0;
  }

  // Before the camera is placed: how far this frame shakes, and the slow moods.
  begin(sim, events, dt) {
    for (const e of events) { const k = SHAKES[e.type]; if (!k) continue; const far = e.type === 'shake' || e.type === 'thunder' ? 0 : Math.hypot((e.x ?? sim.camera.x) - sim.camera.x, (e.y ?? sim.camera.y) - sim.camera.y); this.trauma = Math.max(this.trauma, Math.min(CAPS[e.type] ?? 1, this.trauma + k(e) * Math.max(0, 1 - far / 22))); if (e.type === 'respawn') this.fade = 1; }
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const s = this.trauma * this.trauma * 0.42 * (this.shared.opts.shake ?? 1), t = sim.t * 38; this.shake[0] = s * (Math.sin(t * 1.1) + Math.sin(t * 2.3 + 1)) * 0.5; this.shake[1] = s * (Math.sin(t * 1.4 + 2) + Math.sin(t * 2.7)) * 0.5;
    const ease = (v, to, rate) => v + (to - v) * Math.min(1, dt * rate), cr = sim.creature;
    this.mind = ease(this.mind, sim.control.mode === 'body' ? 0 : 1, 5); this.hurt = Math.max(ease(this.hurt, 0, 3), cr.hurt || 0); this.dim = ease(this.dim, cr.dim || 0, 6); this.feast = ease(this.feast || 0, cr.alive && cr.feast > 0 ? 1 : 0, 3);
    this.fade = sim.status === 'dead' ? Math.min(1, this.fade + dt * 0.75) : Math.max(0, this.fade - dt * 1.6);
  }

  scenes() { return [this.down.s, this.up.s, this.final.s, this.smooth.s]; }
  draw(pass, target) { this.gl.setRenderTarget(target); this.gl.render(pass.s, this.camera); }

  frame(sim, events, dt, view, image, off) {
    const f = this.final.u, { mips } = this, q = this.shared.quality;
    if (!off.has('bloom')) {
      let from = image, w = this.shared.uniforms.uResolution.value.x, h = this.shared.uniforms.uResolution.value.y;
      mips.forEach((m, i) => { const d = this.down.u; d.uImage.value = from; d.uTexel.value.set((i || q ? 1 : 2) / w, (i || q ? 1 : 2) / h); d.uFirst.value = i ? 0 : 1; this.draw(this.down, m); from = m.texture; w = m.width; h = m.height; });
      for (let i = mips.length - 1; i > 0; i--) { const u = this.up.u; u.uImage.value = mips[i].texture; u.uTexel.value.set(0.7 / mips[i].width, 0.7 / mips[i].height); u.uGain.value = 0.95; this.draw(this.up, mips[i - 1]); }
    }
    const cr = sim.creature, dead = sim.status === 'dead';
    f.uImage.value = image; f.uBloom.value = mips[0].texture; f.uHum.value.set(cr.x, cr.y, cr.hum ?? 99, 0); f.uMind.value = this.mind; f.uHurt.value = this.hurt * (this.shared.opts.flash === false ? 0.4 : 1); f.uDim.value = this.dim;
    f.uCameraZ.value = view.h / view.scale / 2 / Math.tan((14 * Math.PI) / 180); f.uFade.value = this.fade; f.uIris.value.set(cr.x, cr.y); f.uAlarm.value = sim.alarm ? 0.5 + 0.5 * Math.sin(sim.t * 4.2) : 0; f.uGrain.value = dead ? 0.07 : 0.028;
    f.uExposure.value = EXPOSURE * (this.shared.opts.brightness || 1) * (1 + (0.55 * (this.shared.mood?.pulse || 0) + 0.07 * this.feast * Math.max(0, Math.sin(sim.t * 11)) ** 3) * (this.shared.opts.flash === false ? 0.3 : 1));
    f.uSat.value = this.sat * (1 + 0.22 * this.feast);
    if (off.has('final')) return;
    this.draw(this.final, this.ldr);
    if (this.ldr) { this.smooth.u.uImage.value = this.ldr.texture; this.draw(this.smooth, null); }
  }
}
