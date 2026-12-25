// Every tendril, filament and thread is one instance of the same strip, bent along points kept in a texture. One draw call.
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL } from './glsl.js';

export const RIBBON = { FLESH: 0, HAIR: 1, THREAD: 2, CABLE: 3 };
const POINTS = 16, COLS = POINTS + 3;

const VERT = /* glsl */ `
uniform sampler2D uRibbon;
uniform float uTime;
attribute vec2 aAlong;
varying vec2 vWorld, vSt; varying vec4 vHead, vTint, vCore; varying vec2 vDir; varying float vLen, vWide;
vec4 at(int i) { return texelFetch(uRibbon, ivec2(i, gl_InstanceID), 0); }
void main() {
  vHead = at(${POINTS}); vTint = at(${POINTS + 1}); vCore = at(${POINTS + 2});
  int n = int(vHead.x), last = n - 1;
  float f = aAlong.x * float(last); int i = min(int(f), last - 1); float t = f - float(i), t2 = t * t, t3 = t2 * t;
  vec4 a = at(max(i - 1, 0)), b = at(i), c = at(i + 1), d = at(min(i + 2, last));
  vec4 p = 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t2 + (3.0 * b - a - 3.0 * c + d) * t3);
  vec2 dir = 0.5 * ((c.xy - a.xy) + 2.0 * (2.0 * a.xy - 5.0 * b.xy + 4.0 * c.xy - d.xy) * t + 3.0 * (3.0 * b.xy - a.xy - 3.0 * c.xy + d.xy) * t2);
  dir = length(dir) > 1e-5 ? normalize(dir) : vec2(1.0, 0.0);
  float wide = max(p.w, 0.0);
  // Flesh is lumpy and carries a loose frill that ripples toward the tip.
  if (vTint.w < 0.5) wide *= 1.0 + 0.16 * sin(aAlong.x * 31.0 + vHead.y * 40.0) + aAlong.y * 0.30 * sin(aAlong.x * 19.0 - uTime * 2.2 + vHead.y * 17.0) * smoothstep(0.1, 0.4, aAlong.x);
  vec2 w = p.xy + vec2(-dir.y, dir.x) * aAlong.y * wide;
  vWorld = w; vSt = aAlong; vDir = dir; vLen = distance(at(0).xy, at(last).xy); vWide = wide;
  // Placed on the play plane, but sorted by its own depth, so that it meets the walls exactly.
  vec4 clip = projectionMatrix * viewMatrix * vec4(w.x, -w.y, 0.0, 1.0), deep = projectionMatrix * viewMatrix * vec4(w.x, -w.y, p.z, 1.0);
  gl_Position = vec4(clip.xy, vTint.w > 1.5 && vTint.w < 2.5 ? -clip.w * 0.99 : deep.z / deep.w * clip.w, clip.w);
}`;

const FRAG = /* glsl */ `
precision highp float;
${LIGHT_GLSL}
uniform float uTime;
varying vec2 vWorld, vSt; varying vec4 vHead, vTint, vCore; varying vec2 vDir; varying float vLen, vWide;
void main() {
  float s = vSt.x, v = vSt.y, kind = vTint.w, seed = vHead.y, glow = vHead.z, alpha = vHead.w;
  if (kind > 2.5) { // a rubber hose with a stripe wound round it
    float z = sqrt(max(1.0 - v * v, 0.0)); vec3 n = normalize(vec3(-vDir.y * v, -vDir.x * v, z + 0.1)); float turn = smoothstep(0.35, 0.5, abs(fract(s * vLen * 1.6 + v * 0.18) - 0.5));
    gl_FragColor = vec4(shade(vWorld, n, mix(vTint.rgb, vCore.rgb, turn), 0.5, 0.0) + vTint.rgb * uAmbient, 1.0) * alpha * (1.0 - smoothstep(0.85, 1.0, abs(v))); return;
  }
  if (kind > 1.5) { // a thread into a mind: a hair of light with beats running along it
    float core = exp(-v * v * 90.0), halo = exp(-v * v * 7.0) * 0.16;
    float run = fract(s * max(vLen * 0.22, 0.6) - uTime * 1.1 + seed), beat = smoothstep(0.86, 1.0, run) + 0.6 * smoothstep(0.93, 1.0, fract(run * 2.0 + 0.3));
    float ends = smoothstep(0.0, 0.05, s);
    vec3 c = vTint.rgb * (core * (0.55 + 2.4 * beat) + halo * (0.5 + 1.6 * beat)) + vCore.rgb * core * (0.25 + beat);
    gl_FragColor = vec4(c * alpha * ends * (0.8 + glow), 0.0); return;
  }
  float round = sqrt(max(1.0 - v * v, 0.0));
  vec2 side = vec2(-vDir.y, vDir.x);
  if (kind > 0.5) { // a filament: thin, nearly clear, a bead of light at the end
    vec3 light = lightAt(vWorld);
    vec3 c = vTint.rgb * (light * 0.40 + 0.012) * (0.4 + 0.6 * (1.0 - round)) + vCore.rgb * glow * (0.03 + 0.85 * s * s * s * s + 0.20 * smoothstep(0.90, 1.0, fract(s - uTime * 0.35 + seed)));
    float a = alpha * smoothstep(0.0, 0.5, round);
    gl_FragColor = vec4(c * a, a * 0.75 * (1.0 - s * s)); return;
  }
  // Living rope: soft rings of muscle, a wet skin, a pale nerve down the middle with a slow beat in it.
  float along = s * vLen / (0.05 + vWide * 1.6), ring = sin(along * 3.4 + seed * 20.0), bump = ring * 0.22;
  vec3 n = normalize(vec3(side.x * v + vDir.x * bump, -(side.y * v + vDir.y * bump), round + 0.15));
  vec3 light = lightAt(vWorld); light /= 1.0 + 0.8 * dot(light, vec3(0.3, 0.5, 0.2));
  vec3 lit = shade(vWorld, n, vTint.rgb * (0.85 + 0.15 * ring) * (0.55 + 0.9 * round), 0.8, 0.0);
  float rim = pow(1.0 - round, 3.0), beat = pow(0.5 + 0.5 * cos(6.283 * (s * 0.9 - uTime * 0.35 + seed * 5.0)), 9.0);
  float nerve = exp(-(v * v) * 5.5);
  vec3 c = lit + rim * (light * vec3(0.20, 0.36, 0.42) + vCore.rgb * (0.02 + glow * 0.10)) + vCore.rgb * nerve * glow * (0.045 + 0.42 * beat) * (1.0 - 0.6 * s);
  float edge = 1.0 - smoothstep(0.80, 1.0, abs(v)), a = alpha * edge * mix(0.92, 0.70, nerve);
  gl_FragColor = vec4(c * edge * alpha, a);
}`;

export class Ribbons {
  constructor(shared, max = 192, segments = 30) {
    this.max = max; this.count = 0;
    this.data = new Float32Array(max * COLS * 4);
    this.tex = new THREE.DataTexture(this.data, COLS, max, THREE.RGBAFormat, THREE.FloatType);
    const g = new THREE.InstancedBufferGeometry(), along = [], idx = [];
    for (let i = 0; i <= segments; i++) along.push(i / segments, -1, i / segments, 1);
    for (let i = 0; i < segments; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 2)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((segments + 1) * 6), 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared.uniforms, uRibbon: { value: this.tex } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false;
  }
  begin() { this.count = 0; }
  // Starts a ribbon of n points and returns the offset of its first point (x, y, z, half width each), or -1 when full.
  add(n, kind, seed, glow, alpha, tint, core, extra = 0) {
    if (this.count >= this.max) return -1;
    const o = this.count++ * COLS * 4, d = this.data, m = o + POINTS * 4;
    d[m] = n; d[m + 1] = seed; d[m + 2] = glow; d[m + 3] = alpha;
    d[m + 4] = tint[0]; d[m + 5] = tint[1]; d[m + 6] = tint[2]; d[m + 7] = kind;
    d[m + 8] = core[0]; d[m + 9] = core[1]; d[m + 10] = core[2]; d[m + 11] = extra;
    return o;
  }
  end() { this.mesh.geometry.instanceCount = this.count; this.tex.needsUpdate = true; }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// A light rope: points that remember where they were. Cheap follow-through for everything that dangles.
export class Rope {
  constructor(n) { this.n = n; this.p = new Float32Array(n * 2); this.q = new Float32Array(n * 2); this.fresh = true; }
  reset(x, y, x1 = x, y1 = y) { for (let i = 0; i < this.n; i++) { const k = i / (this.n - 1); this.p[i * 2] = this.q[i * 2] = x + (x1 - x) * k; this.p[i * 2 + 1] = this.q[i * 2 + 1] = y + (y1 - y) * k; } this.fresh = false; }
  // One fixed step. The root is pinned; the tip too when `held`. ax, ay: acceleration. flow: small swaying force.
  step(x0, y0, x1, y1, held, length, ax, ay, keep, t, flow, seed, rounds = 4) {
    const { p, q, n } = this, last = n - 1, seg = length / last, dt2 = 1 / 3600;
    if (this.fresh || Math.abs(p[0] - x0) + Math.abs(p[1] - y0) > 4) this.reset(x0, y0, held ? x1 : x0, held ? y1 : y0);
    for (let i = 1; i < n; i++) {
      const j = i * 2, vx = (p[j] - q[j]) * keep, vy = (p[j + 1] - q[j + 1]) * keep, w = i / last;
      q[j] = p[j]; q[j + 1] = p[j + 1];
      p[j] += vx + (ax + flow * w * Math.sin(t * 1.7 + seed * 40 + i * 0.9)) * dt2; p[j + 1] += vy + (ay + flow * w * Math.cos(t * 1.3 + seed * 70 + i * 0.7)) * dt2;
    }
    for (let r = 0; r < rounds; r++) {
      p[0] = x0; p[1] = y0; if (held) { p[last * 2] = x1; p[last * 2 + 1] = y1; }
      for (let i = 0; i < last; i++) {
        const a = i * 2, b = a + 2, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], d = Math.sqrt(dx * dx + dy * dy) || 1e-6, k = (d - seg) / d;
        if (k < 0 && held) continue; // a slack rope may bunch up
        const wa = i === 0 ? 0 : 0.5, wb = i === last - 1 && held ? 0 : 1 - wa;
        p[a] += dx * k * wa; p[a + 1] += dy * k * wa; p[b] -= dx * k * wb; p[b + 1] -= dy * k * wb;
      }
    }
    p[0] = x0; p[1] = y0;
  }
}
