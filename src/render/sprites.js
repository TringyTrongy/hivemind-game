// Pooled billboards, tumbling chunks and ripples: the raw material of every effect. Three draw calls.
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL, NOISE_GLSL } from './glsl.js';

export const SPR = { GLOW: 0, SPARK: 1, SMOKE: 2, BUBBLE: 3, SHARD: 4, JELLY: 5, STAR: 6, FLAME: 7, DROP: 8, EGG: 9 };
const MAX = 2048, CHUNKS = 160, RIPPLES = 8;
const BUDGET = [300, 700, 1200, 1800], CHUNK_BUDGET = [30, 70, 120, 160];
const hyp = (x, y) => Math.sqrt(x * x + y * y); // Math.hypot is slow and leaves garbage
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const inst = (g, name, n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
const flush = (a, count) => { a.clearUpdateRanges(); a.addUpdateRange(0, count * a.itemSize); a.needsUpdate = true; };
const OVER = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const SPRITE_VERT = /* glsl */ `
attribute vec4 aPlace, aLook, aTint; attribute float aAge;
varying vec2 vUv, vWorld; varying vec4 vTint; varying vec4 vLook; varying float vAge;
void main() {
  float c = cos(aLook.x), s = sin(aLook.x); vec2 p = position.xy * vec2(aPlace.w * aLook.y, aPlace.w); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  vUv = position.xy; vTint = aTint; vLook = aLook; vAge = aAge; vWorld = aPlace.xy + p;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld.x, -vWorld.y, aPlace.z, 1.0);
}`;

const SPRITE_FRAG = /* glsl */ `
precision highp float;
${LIGHT_GLSL}
${NOISE_GLSL}
uniform sampler2D uScene; uniform vec2 uResolution; uniform float uTime, uCheap;
varying vec2 vUv, vWorld; varying vec4 vTint; varying vec4 vLook; varying float vAge;
void main() {
  int kind = int(vLook.z + 0.5); float r = length(vUv), seed = vLook.w, a = vTint.a; vec3 c = vTint.rgb;
  if (kind == 2) { // smoke, steam, dust: eaten away as it ages, lit by the room
    float n = fbm(vUv * 1.7 + seed * 37.0 + vAge * 0.8), d = smoothstep(1.0, 0.15, r + (n - 0.45) * 1.1) * smoothstep(1.0, 0.7, r); d *= smoothstep(0.0, 0.35, n + 0.35 - vAge * 0.55);
    vec3 l = lightAt(vWorld); l = l / (1.0 + 0.4 * l); gl_FragColor = vec4(c * (l * (0.75 + 0.5 * n) + 0.01), 1.0) * d * a; return;
  }
  if (r > 1.0) discard;
  if (kind == 0) { float g = exp(-r * r * 5.0) - 0.0067; gl_FragColor = vec4(c * g * a + c * exp(-r * r * 60.0) * a * 1.5, 0.0); return; }
  if (kind == 1) { float g = max(0.0, 1.0 - abs(vUv.y)) * smoothstep(-1.0, 0.7, vUv.x) * smoothstep(1.0, 0.8, vUv.x); gl_FragColor = vec4(c * g * g * a * 2.5, 0.0); return; }
  if (kind == 3) { vec3 l = lightAt(vWorld); float ring = smoothstep(0.62, 0.92, r) * smoothstep(1.0, 0.94, r), hi = exp(-dot(vUv - vec2(-0.35, 0.4), vUv - vec2(-0.35, 0.4)) * 26.0); gl_FragColor = vec4((l + 0.02) * (ring * 0.55 + hi * 1.2 + 0.04) * c, ring * 0.12) * a; return; }
  if (kind == 4) { vec2 q = vUv; float cut = max(max(q.x * 0.9 + q.y * 0.45, -q.x * 0.7 + q.y * 0.6), max(-q.y * 1.1 - q.x * 0.25, q.x * 0.3 - q.y * 0.95)) - 0.52; if (cut > 0.0) discard;
    vec3 l = lightAt(vWorld); float flashy = pow(abs(sin(vLook.x * 3.0 + seed * 9.0)), 12.0); gl_FragColor = vec4(c * l * (0.35 + 2.6 * flashy) + l * smoothstep(-0.10, 0.0, cut) * 0.35, 0.35) * a; return; }
  if (kind == 5) { float z = sqrt(1.0 - r * r); vec3 l = lightAt(vWorld); float rim = pow(1.0 - z, 2.0), hi = exp(-dot(vUv - vec2(-0.3, 0.4), vUv - vec2(-0.3, 0.4)) * 30.0); vec3 k = vec3(0.02, 0.06, 0.09) * l * 2.0 + c * (0.10 + rim * 0.8) + l * (hi * 1.2 + rim * vec3(0.25, 0.4, 0.45)); gl_FragColor = vec4(k, 0.55) * a * smoothstep(1.0, 0.92, r); return; }
  if (kind == 6) { float g = exp(-abs(vUv.x) * 26.0) * exp(-abs(vUv.y) * 3.2) + exp(-abs(vUv.y) * 26.0) * exp(-abs(vUv.x) * 5.5) * 0.7 + exp(-r * r * 40.0); gl_FragColor = vec4((c + 0.35 * exp(-r * r * 60.0)) * g * a * smoothstep(1.0, 0.7, r), 0.0); return; }
  if (kind == 7) { // flame: hot at birth, ragged at the end
    float n = fbm(vUv * vec2(1.6, 1.6) + vec2(seed * 31.0, seed * 17.0 - uTime * 2.4)), d = smoothstep(1.0, 0.1, r + (n - 0.4) * (0.9 + vAge)), heat = d * (1.0 - vAge) * 1.4;
    vec3 k = mix(vec3(0.85, 0.10, 0.01), vec3(1.0, 0.62, 0.16), smoothstep(0.15, 0.75, heat)); k = mix(k, vec3(1.0, 0.92, 0.75), smoothstep(0.8, 1.3, heat)); gl_FragColor = vec4(k * c * d * a * (0.45 + 1.15 * heat), d * a * (0.18 + 0.3 * vAge)); return;
  }
  if (kind == 8) { vec3 l = lightAt(vWorld); float g = smoothstep(1.0, 0.3, r), hi = exp(-dot(vUv - vec2(0.2, 0.3), vUv - vec2(0.2, 0.3)) * 12.0); gl_FragColor = vec4(l * c * (0.35 + hi * 1.6) * g, g * 0.25) * a; return; }
  // 9: an egg, a lobe left behind with a light asleep in it
  float w = 1.0 + 0.05 * sin(atan(vUv.y, vUv.x) * 3.0 + uTime * 0.8 + seed * 9.0), q = r / (0.72 * w); if (q > 1.0) { gl_FragColor = vec4(c * exp(-(q - 1.0) * 7.0) * 0.06 * smoothstep(1.0, 0.8, r), 0.0) * a; return; }
  float z = sqrt(1.0 - q * q); vec2 uv = gl_FragCoord.xy / uResolution; vec3 back = texture2D(uScene, uv - vUv * (1.0 - z) * 0.03).rgb, l = lightAt(vWorld);
  float vein = pow(abs(cos(atan(vUv.y, vUv.x) * 4.0 + seed * 20.0 + r * 3.0)), 18.0) * smoothstep(0.1, 0.5, q), beat = 0.75 + 0.25 * sin(uTime * 1.6 + seed * 30.0), rim = pow(1.0 - z, 2.2), hi = pow(max(0.0, dot(normalize(vec3(vUv, z)), normalize(vec3(-0.35, 0.6, 0.75)))), 60.0);
  vec3 k = back * exp(-z * vec3(1.9, 1.1, 0.9)) + c * beat * (exp(-q * q * 22.0) * 2.0 + exp(-q * q * 3.0) * 0.28 + vein * 0.22) + rim * (l * vec3(0.5, 0.8, 0.9) + c * 0.35) + l * hi * 1.5;
  gl_FragColor = vec4(k, 1.0 - 0.55 * uCheap) * a * smoothstep(1.0, 0.95, q);
}`;

const CHUNK_VERT = /* glsl */ `
attribute vec4 aPlace, aSpin; attribute vec3 aSize; attribute vec4 aTint;
varying vec3 vPos, vNor, vAt; varying vec4 vTint;
void main() {
  float a = aSpin.x, b = aSpin.y; mat3 m = mat3(cos(a), sin(a), 0.0, -sin(a), cos(a), 0.0, 0.0, 0.0, 1.0) * mat3(cos(b), 0.0, -sin(b), 0.0, 1.0, 0.0, sin(b), 0.0, cos(b));
  vAt = position * aSize; vNor = m * normalize(normal / max(aSize, vec3(0.01))); vPos = m * vAt * aPlace.w + vec3(aPlace.x, -aPlace.y, aPlace.z); vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`;
const CHUNK_FRAG = /* glsl */ `
precision highp float;
${LIGHT_GLSL}
varying vec3 vPos, vNor, vAt; varying vec4 vTint;
void main() { vec2 w = vec2(vPos.x, -vPos.y); vec3 n = normalize(vNor); float grain = 0.8 + 0.3 * sin(vAt.y * 90.0 + vAt.x * 7.0); gl_FragColor = vec4(shade(w, n, vTint.rgb * grain, vTint.a, vTint.a) + vTint.rgb * uAmbient, 1.0); }`;

const RIPPLE_VERT = /* glsl */ `
attribute vec4 aPlace, aTint; varying vec2 vUv; varying vec4 vTint, vPlace;
void main() { vUv = position.xy; vTint = aTint; vPlace = aPlace; gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + position.x * aPlace.z, -aPlace.y + position.y * aPlace.z, 0.3, 1.0); }`;
const RIPPLE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uScene; uniform vec2 uResolution; varying vec2 vUv; varying vec4 vTint, vPlace;
void main() { float r = length(vUv), d = (r - 0.9) * vPlace.z / vPlace.w, band = exp(-d * d * 3.0); if (band < 0.01 || r > 1.0) discard; float fade = smoothstep(1.0, 0.985, r);
  vec2 uv = gl_FragCoord.xy / uResolution + vUv / max(r, 0.01) * sin(d * 3.0) * band * 0.012 * vTint.a; gl_FragColor = vec4(texture2D(uScene, uv).rgb + vTint.rgb * exp(-d * d * 16.0) * vTint.a, 1.0) * fade * smoothstep(0.01, 0.12, band); }`;

export class Sprites {
  constructor(shared) {
    this.shared = shared; this.n = 0; this.live = 0; this.time = 0;
    // px py pz vx vy size grow rot spin stretch kind seed r g b a life age grav drag bounce fade
    this.p = new Float32Array(MAX * 22); this.chunks = []; this.ripples = [];
    const uniforms = { ...shared.uniforms }, g = quad(), c = boxes(), w = quad();
    this.a = { place: inst(g, 'aPlace', MAX, 4), look: inst(g, 'aLook', MAX, 4), tint: inst(g, 'aTint', MAX, 4), age: inst(g, 'aAge', MAX, 1) };
    this.c = { place: inst(c, 'aPlace', CHUNKS, 4), spin: inst(c, 'aSpin', CHUNKS, 4), size: inst(c, 'aSize', CHUNKS, 3), tint: inst(c, 'aTint', CHUNKS, 4) };
    this.w = { place: inst(w, 'aPlace', RIPPLES, 4), tint: inst(w, 'aTint', RIPPLES, 4) };
    const mesh = (geo, vertexShader, fragmentShader, more) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...more })); m.frustumCulled = false; return m; };
    this.sprites = mesh(g, SPRITE_VERT, SPRITE_FRAG, OVER); this.sprites.renderOrder = 20;
    this.solid = mesh(c, CHUNK_VERT, CHUNK_FRAG); this.waves = mesh(w, RIPPLE_VERT, RIPPLE_FRAG, OVER); this.waves.renderOrder = 5;
  }
  clear() { this.live = 0; this.chunks.length = 0; this.ripples.length = 0; }
  get room() { return BUDGET[this.shared.quality ?? 2] - this.live; }

  // A particle that lives on. When the pool is full the oldest makes way.
  add(kind, x, y, vx, vy, size, life, color, alpha = 1, o = {}) {
    const max = BUDGET[this.shared.quality ?? 2]; let i = this.live; if (i >= max) i = Math.floor(Math.random() * max); else this.live++;
    const p = this.p, j = i * 22; p[j] = x; p[j + 1] = y; p[j + 2] = o.z ?? 0.3; p[j + 3] = vx; p[j + 4] = vy; p[j + 5] = size; p[j + 6] = o.grow || 0; p[j + 7] = o.rot ?? Math.random() * 6.28; p[j + 8] = o.spin || 0; p[j + 9] = o.stretch || 0; p[j + 10] = kind; p[j + 11] = Math.random();
    p[j + 12] = color[0]; p[j + 13] = color[1]; p[j + 14] = color[2]; p[j + 15] = alpha; p[j + 16] = life; p[j + 17] = 0; p[j + 18] = o.grav || 0; p[j + 19] = o.drag || 0; p[j + 20] = o.bounce || 0; p[j + 21] = o.fade ?? 0.5;
  }
  chunk(x, y, vx, vy, size, color, metal = 0, life = 4) {
    const max = CHUNK_BUDGET[this.shared.quality ?? 2]; if (this.chunks.length >= max) this.chunks.shift();
    this.chunks.push({ x, y, z: (Math.random() - 0.3) * 0.8, vx, vy, a: Math.random() * 6, b: Math.random() * 6, va: (Math.random() - 0.5) * 18, vb: (Math.random() - 0.5) * 14, size, color, metal, life });
  }
  ripple(x, y, r0, speed, width, color, alpha, life) { if (this.ripples.length >= RIPPLES) this.ripples.shift(); this.ripples.push({ x, y, r: r0, speed, width, color, alpha, life, t: 0 }); }

  step(sim, dt) {
    const p = this.p, solid = sim.solidAt;
    for (let i = 0; i < this.live; i++) {
      const j = i * 22; p[j + 17] += dt;
      if (p[j + 17] >= p[j + 16]) { this.live--; if (i !== this.live) p.copyWithin(j, this.live * 22, this.live * 22 + 22); i--; continue; }
      const k = Math.exp(-p[j + 19] * dt); p[j + 4] += p[j + 18] * dt; p[j + 3] *= k; p[j + 4] *= k; let x = p[j] + p[j + 3] * dt, y = p[j + 1] + p[j + 4] * dt;
      if (p[j + 20] && solid(Math.floor(x), Math.floor(y))) { if (!solid(Math.floor(p[j]), Math.floor(y))) { p[j + 3] *= -p[j + 20]; x = p[j]; } else { p[j + 4] *= -p[j + 20]; p[j + 3] *= 0.7; y = p[j + 1]; } }
      p[j] = x; p[j + 1] = y; p[j + 5] = Math.max(0, p[j + 5] + p[j + 6] * dt); p[j + 7] += p[j + 8] * dt;
    }
    this.chunks = this.chunks.filter((c) => {
      c.life -= dt; if (c.life <= 0) return false; if (c.rest) return true;
      c.vy += 24 * dt; const wet = sim.waterAt(c.x, c.y); if (wet) { c.vx *= 0.95; c.vy *= 0.9; }
      const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt; if (solid(Math.floor(nx), Math.floor(c.y))) c.vx *= -0.35; else c.x = nx;
      if (solid(Math.floor(c.x), Math.floor(ny + 0.05))) { if (c.vy > 0) { c.va = c.vx * 4; if (Math.abs(c.vy) < 1.5) { c.rest = true; c.a = Math.round(c.a / 3.1416) * 3.1416 + (Math.random() - 0.5) * 0.2; c.y = Math.floor(ny + 0.05) - c.size[1] * 0.6; } } c.vy *= -0.32; c.vx *= 0.6; c.vb *= 0.6; } else c.y = ny;
      c.a += c.va * dt; c.b += c.vb * dt; return true;
    });
    this.ripples = this.ripples.filter((r) => { r.t += dt; r.r += r.speed * dt; return r.t < r.life; });
  }

  begin() {
    this.n = 0; const p = this.p;
    for (let i = 0; i < this.live; i++) {
      const j = i * 22, age = p[j + 17] / p[j + 16], f = p[j + 21], vis = age < 0.08 && p[j + 10] === SPR.SMOKE ? age / 0.08 : age > 1 - f ? (1 - age) / f : 1; let rot = p[j + 7], stretch = 1;
      if (p[j + 9]) { const v = hyp(p[j + 3], p[j + 4]); rot = Math.atan2(-p[j + 4], p[j + 3]); stretch = 1 + v * p[j + 9]; }
      this.now(p[j + 10], p[j], p[j + 1], p[j + 5], p[j + 12], p[j + 13], p[j + 14], p[j + 15] * vis, rot, stretch, p[j + 11], p[j + 2], age);
    }
  }
  // One frame only: glints, shots, wisps.
  now(kind, x, y, size, r, g, b, alpha, rot = 0, stretch = 1, seed = 0, z = 0.35, age = 0) {
    const i = this.n; if (i >= MAX) return; this.n++;
    const P = this.a.place.array, L = this.a.look.array, T = this.a.tint.array, j = i * 4; P[j] = x; P[j + 1] = y; P[j + 2] = z; P[j + 3] = size; L[j] = -rot; L[j + 1] = stretch; L[j + 2] = kind; L[j + 3] = seed; T[j] = r; T[j + 1] = g; T[j + 2] = b; T[j + 3] = alpha; this.a.age.array[i] = age;
  }
  // Empty meshes stay visible: they cost no draw call, and their shaders are ready before the first explosion.
  end() {
    for (const k in this.a) flush(this.a[k], this.n); this.sprites.geometry.instanceCount = this.n;
    this.chunks.forEach((c, i) => { const s = Math.min(1, c.life * 2); this.c.place.array.set([c.x, c.y, c.z, s], i * 4); this.c.spin.array.set([-c.a, c.b, 0, 0], i * 4); this.c.size.array.set(c.size, i * 3); this.c.tint.array.set([c.color[0], c.color[1], c.color[2], c.metal], i * 4); });
    for (const k in this.c) flush(this.c[k], this.chunks.length); this.solid.geometry.instanceCount = this.chunks.length;
    this.ripples.forEach((r, i) => { const f = (1 - r.t / r.life) * Math.min(1, Math.max(0, r.r / r.width - 0.6)); this.w.place.array.set([r.x, r.y, r.r / 0.9, r.width], i * 4); this.w.tint.array.set([...r.color, r.alpha * f], i * 4); });
    for (const k in this.w) flush(this.w[k], this.ripples.length); this.waves.geometry.instanceCount = this.shared.quality ? this.ripples.length : 0; // they bend the copy of the picture
  }
  dispose() { for (const m of [this.sprites, this.solid, this.waves]) { m.geometry.dispose(); m.material.dispose(); } }
}
// A box with flat faces, for splinters and scrap.
function boxes() { const b = new THREE.BoxGeometry(1, 1, 1), g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal); return g; }
