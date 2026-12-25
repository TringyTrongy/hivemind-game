import * as THREE from '../../vendor/three.module.min.js';
import { PALETTE } from '../config.js';
import { NOISE_GLSL } from './glsl.js';

const RAYS = 512, ROWS = 64, MARGIN = 3, FAR = 1e3, TAU = Math.PI * 2;
const DENSITY = [6, 8, 11, 14];           // light-field texels per world unit, by quality
const POWER = { tube: 1.25, bulb: 1.6, cage: 1.5, flood: 3.4, arc: 5, red: 1.8, sconce: 1.3, screen: 0.7, candle: 1.1 };
const SOFT = { tube: 0.5, bulb: 0.18, cage: 0.18, flood: 0.14, arc: 0.1, red: 0.15, sconce: 0.2, screen: 0.4, candle: 0.12 };

const FIELD_VERT = /* glsl */ `
uniform vec4 uLightRect;
in vec4 aBox;                              // x0, y0, w, h in world units
out vec2 vWorld;
void main() {
  vWorld = aBox.xy + position.xy * aBox.zw;
  vec2 k = (vWorld - uLightRect.xy) / uLightRect.zw;
  gl_Position = vec4(k.x * 2.0 - 1.0, 1.0 - k.y * 2.0, 0.0, 1.0);
}`;

const LIGHT_VERT = /* glsl */ `
uniform vec4 uLightRect;
in vec4 aPos, aCol, aCone, aMore;          // (x, y, z, r) (rgb, soft) (aim x, aim y, cos outer, cos inner) (row, spin, -, -)
out vec2 vWorld; flat out vec4 vPos, vCol, vCone, vMore;
void main() {
  vWorld = aPos.xy + (position.xy * 2.0 - 1.0) * aPos.w; vPos = aPos; vCol = aCol; vCone = aCone; vMore = aMore;
  vec2 k = (vWorld - uLightRect.xy) / uLightRect.zw;
  gl_Position = vec4(k.x * 2.0 - 1.0, 1.0 - k.y * 2.0, 0.0, 1.0);
}`;

// One light: smooth inverse-square falloff that reaches zero at r, a cone, and a polar shadow lookup with a soft edge.
const LIGHT_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPolar; uniform int uTaps;   // shadow samples to each side of the middle
in vec2 vWorld; flat in vec4 vPos, vCol, vCone, vMore;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oDir;
vec2 polar(float a, int row) {
  float f = (a / 6.2831853 + 1.0) * float(${RAYS}) - 0.5; int i = int(floor(f)); f -= float(i);
  return mix(texelFetch(uPolar, ivec2(i & ${RAYS - 1}, row), 0).rg, texelFetch(uPolar, ivec2((i + 1) & ${RAYS - 1}, row), 0).rg, f);
}
void main() {
  vec2 d = vWorld - vPos.xy; float dist = length(d), r = vPos.w;
  if (dist >= r) discard;
  float q = dist / r, core = r * 0.3, w = 1.0 - q * q * q; w *= w;
  float att = w / (1.0 + (dist * dist) / (core * core));
  vec2 dir = d / max(dist, 1e-3);
  if (vCone.z > -1.5) att *= smoothstep(vCone.z, vCone.w, dot(dir, vCone.xy)) + 0.035;
  if (vMore.y != 0.0) att *= 0.25 + 1.5 * pow(max(0.0, dir.x * cos(vMore.y)), 2.0) + 0.5 * max(0.0, sin(vMore.y));
  int row = int(vMore.x);
  if (row >= 0) {
    float a = atan(d.y, d.x), lit = 0.0, spread = (vCol.w * (0.25 + 0.75 * q) + 0.05) / max(dist, 0.5), body = 0.0;
    float n = float(uTaps) * 2.0 + 1.0;
    for (int i = -uTaps; i <= uTaps; i++) {
      vec2 s = polar(a + float(i) * spread / float(uTaps), row);
      lit += 1.0 - smoothstep(s.x + 0.12, s.x + 0.5, dist);
      body += smoothstep(s.y + 0.25, s.y + 0.7, dist);
    }
    att *= lit / n * (1.0 - 0.62 * body / n);
  }
  vec3 c = vCol.rgb * att;
  vec3 to = normalize(vec3(-d.x, d.y, vPos.z));
  oColor = vec4(c, 1.0);
  oDir = vec4(to * dot(c, vec3(0.299, 0.587, 0.114)), 1.0);
}`;

// Light bounced around the rooms: a slow diffusion over half-tile cells that cannot cross walls.
const BOUNCE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPrev, uLight, uCells;
uniform vec4 uLightRect; uniform vec2 uLevel;
in vec2 vUv; out vec4 o;
bool open(vec2 w) { return all(greaterThan(w, vec2(0.0))) && all(lessThan(w, uLevel)) && texelFetch(uCells, ivec2(w), 0).r < 0.5; }
void main() {
  vec2 w = vec2(vUv.x, 1.0 - vUv.y) * uLevel; ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 self = texelFetch(uPrev, p, 0).rgb, sum = vec3(0.0); float n = 0.0; bool here = open(w);
  for (int i = 0; i < 4; i++) {
    ivec2 s = ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0);
    if (open(w + vec2(s.x, -s.y) * 0.5)) { sum += texelFetch(uPrev, p + s, 0).rgb; n += 1.0; }
    else if (here) { sum += self * 0.82; n += 1.0; }
  }
  vec3 v = sum / max(n, 1.0);
  if (here) {
    vec2 uv = (w - uLightRect.xy) / uLightRect.zw; uv.y = 1.0 - uv.y;
    vec3 direct = all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0))) ? texture(uLight, uv).rgb : vec3(0.0);
    v = v * 0.972 + min(direct, vec3(2.5)) * 0.016;
  }
  o = vec4(v, 1.0);
}`;

const APPLY_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPrev; uniform vec2 uLevel;
in vec2 vWorld;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oDir;
vec3 at(vec2 w) { return texture(uPrev, vec2(w.x / uLevel.x, 1.0 - w.y / uLevel.y)).rgb; }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 c = at(vWorld);
  vec2 g = vec2(lum(at(vWorld + vec2(0.6, 0))) - lum(at(vWorld - vec2(0.6, 0))), lum(at(vWorld - vec2(0, 0.6))) - lum(at(vWorld + vec2(0, 0.6))));
  oColor = vec4(c, 1.0); oDir = vec4(g * 0.8, lum(c) * 0.35, 1.0);
}`;

// Water swallows light with depth and folds it into moving lines. Drawn multiplied over the light field.
const WATER_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
in vec2 vWorld; flat in vec4 vBox;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oDir;
${NOISE_GLSL}
float line(vec2 p, float t) { float a = vnoise(p + vec2(t * 0.6, t * 0.2)), b = vnoise(p * 1.3 + vec2(-t * 0.4, 7.0 + t * 0.3)); return pow(1.0 - abs(a - b), 9.0); }
void main() {
  float d = 13.0 * (1.0 - exp(-max(0.0, vWorld.y - vBox.y) / 13.0)); // no deeper than this, or lamps at the bottom of the sea are lost
  vec3 k = exp(-d * vec3(0.26, 0.10, 0.085));
  float c = line(vec2(vWorld.x * 1.25, vWorld.y * 0.5), uTime) + 0.6 * line(vec2(vWorld.x * 2.3 + vWorld.y * 0.35, vWorld.y * 0.3 + 9.0), uTime * 1.3);
  k *= mix(0.55 + 0.75 * c, 0.8, smoothstep(0.0, 10.0, d)) * vec3(0.8, 1.0, 1.04);
  oColor = vec4(k, 1.0); oDir = vec4(k, 1.0);
}`;

const FULL_VERT = 'out vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }';
const WATER_VERT = FIELD_VERT.replace('out vec2 vWorld;', 'out vec2 vWorld; flat out vec4 vBox;').replace('void main() {', 'void main() { vBox = aBox;');

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const instanced = (g, name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a.array; };
const material = (vertexShader, fragmentShader, uniforms, src, dst) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  blending: src ? THREE.CustomBlending : THREE.NoBlending, blendEquation: THREE.AddEquation, blendSrc: src || THREE.OneFactor, blendDst: dst || THREE.ZeroFactor,
});
const target = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, ...more });

const hyp = (x, y) => Math.sqrt(x * x + y * y); // Math.hypot is slow and leaves garbage
const hashId = (id) => { let h = 7; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h % 997) / 997; };

// Draws every light, with 2D shadows, into two small textures that all materials sample.
export class LightField {
  constructor(gl, shared) {
    this.gl = gl; this.shared = shared; this.frameLights = []; this.lampGlow = []; this.camera = new THREE.Camera();
    const u = shared.uniforms;
    this.polarData = new Float32Array(RAYS * ROWS * 2);
    this.polar = new THREE.DataTexture(this.polarData, RAYS, ROWS, THREE.RGFormat, THREE.FloatType);
    this.scratch = new Float32Array(RAYS);
    const lights = quad();
    this.attr = { pos: instanced(lights, 'aPos', ROWS * 2), col: instanced(lights, 'aCol', ROWS * 2), cone: instanced(lights, 'aCone', ROWS * 2), more: instanced(lights, 'aMore', ROWS * 2) };
    this.lights = this.scene(lights, material(LIGHT_VERT, LIGHT_FRAG, { uLightRect: u.uLightRect, uPolar: { value: this.polar }, uTaps: (this.uTaps = { value: 3 }) }, THREE.OneFactor, THREE.OneFactor));
    this.uPrev = { value: null }; this.uLight = { value: null }; this.uCells = { value: null }; this.uLevel = { value: new THREE.Vector2(1, 1) };
    this.bounce = this.scene(quad(), material(FULL_VERT, BOUNCE_FRAG, { uPrev: this.uPrev, uLight: this.uLight, uCells: this.uCells, uLevel: this.uLevel, uLightRect: u.uLightRect }));
    const all = quad(); this.applyBox = instanced(all, 'aBox', 1);
    this.apply = this.scene(all, material(FIELD_VERT, APPLY_FRAG, { uLightRect: u.uLightRect, uPrev: this.uPrev, uLevel: this.uLevel }, THREE.OneFactor, THREE.OneFactor));
    const water = quad(); this.waterBox = instanced(water, 'aBox', 16);
    this.water = this.scene(water, material(WATER_VERT, WATER_FRAG, { uLightRect: u.uLightRect, uTime: u.uTime }, THREE.ZeroFactor, THREE.SrcColorFactor));
  }

  scene(geometry, mat) {
    const mesh = new THREE.Mesh(geometry, mat), s = new THREE.Scene();
    mesh.frustumCulled = false; geometry.instanceCount = 1; s.add(mesh); s.mesh = mesh;
    return s;
  }

  setLevel(sim) {
    const g = sim.grid;
    this.occ = new Uint8Array(g.w * g.h); this.w = g.w; this.h = g.h;
    this.uCells.value?.dispose(); this.cells = this.uCells.value = new THREE.DataTexture(this.occ, g.w, g.h, THREE.RedFormat, THREE.UnsignedByteType);
    this.cells.unpackAlignment = 1; this.uLevel.value.set(g.w, g.h);
    this.cache = new Map(); this.doorKey = null; this.warm = 48; this.flicker = new Map();
    this.pair?.forEach((t) => t.dispose());
    this.pair = [0, 1].map(() => target(g.w * 2, g.h * 2, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    for (const t of this.pair) { this.gl.setRenderTarget(t); this.gl.setClearColor(0, 1); this.gl.clear(true, false, false); }
    this.refreshCells(sim);
  }

  // Light passes glass, grates and open doors. A door that moves makes the shadow cache of the level stale.
  refreshCells(sim) {
    const { w, h, occ } = this; let key = '';
    for (const d of sim.doors) key += d.broken || d.open > 0.5 || d.kind === 'glass' || d.kind === 'grate' ? '0' : '1';
    if (key === this.doorKey) return;
    this.doorKey = key; this.cache.clear();
    for (let i = 0; i < occ.length; i++) occ[i] = sim.grid.tiles[i] === 1 ? 255 : 0;
    sim.doors.forEach((d, i) => {
      if (key[i] === '0') return;
      for (let r = Math.max(0, Math.floor(d.y - d.h / 2)); r < Math.min(h, d.y + d.h / 2); r++) for (let c = Math.max(0, Math.floor(d.x - d.w / 2)); c < Math.min(w, d.x + d.w / 2); c++) occ[r * w + c] = 255;
    });
    this.cells.needsUpdate = true;
  }

  // Fills `out` with the distance to the first wall for RAYS directions around (x, y).
  cast(x, y, r, out, step = 1) {
    const { w, h, occ } = this, c0 = Math.floor(x), r0 = Math.floor(y);
    for (let i = 0; i < RAYS; i += step) {
      const a = ((i + 0.5) / RAYS) * TAU, dx = Math.cos(a), dy = Math.sin(a), sc = dx > 0 ? 1 : -1, sr = dy > 0 ? 1 : -1;
      const tdx = Math.abs(1 / dx), tdy = Math.abs(1 / dy);
      let c = c0, q = r0, tx = (dx > 0 ? c + 1 - x : x - c) * tdx, ty = (dy > 0 ? q + 1 - y : y - q) * tdy, t = 0;
      while (t < r) {
        if (tx < ty) { t = tx; tx += tdx; c += sc; } else { t = ty; ty += tdy; q += sr; }
        if (c < 0 || q < 0 || c >= w || q >= h || occ[q * w + c]) break;
      }
      for (let j = 0; j < step; j++) out[i + j] = t;
    }
    return out;
  }

  // People and big things throw a half shadow through the beam.
  castBodies(row, x, y, r, bodies) {
    const p = this.polarData, base = row * RAYS * 2;
    for (const b of bodies) {
      const dx = b.x - x, dy = b.y - y, d = hyp(dx, dy);
      if (d > r || d < b.r * 1.6) continue;
      const a = Math.atan2(dy, dx) / TAU * RAYS, half = Math.max(1, Math.asin(Math.min(1, b.r / d)) / TAU * RAYS);
      for (let i = Math.floor(a - half); i <= a + half; i++) { const k = base + (((i % RAYS) + RAYS) % RAYS) * 2 + 1; if (p[k] > d) p[k] = d; }
    }
  }

  bodies(sim) {
    const list = this.bodyList ||= []; let n = 0;
    const put = (x, y, r) => { const b = list[n] ||= {}; b.x = x; b.y = y; b.r = r; n++; };
    for (const h of sim.humans) if (!h.gone && h.alive && h.pose !== 'sleep') { put(h.x, h.y - 0.45, 0.24); put(h.x, h.y - 0.95, 0.27); put(h.x, h.y - 1.5, 0.17); }
    for (const p of sim.props) if (!p.broken && p.w > 0.65) put(p.x, p.y, p.w * 0.45);
    list.length = n;
    return list;
  }

  resize(viewW, viewH) {
    const density = DENSITY[this.shared.quality], w = Math.ceil((viewW + MARGIN * 2) * density), h = Math.ceil((viewH + MARGIN * 2) * density);
    if (this.rt && this.rt.width === w && this.rt.height === h) return;
    this.rt?.dispose();
    this.rt = target(w, h, { count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.density = density;
    this.shared.uniforms.uLightColor.value = this.rt.textures[0]; this.shared.uniforms.uLightDir.value = this.rt.textures[1]; this.uLight.value = this.rt.textures[0];
  }

  onEvents(events) {
    for (const e of events) if (e.type === 'lamp_flicker' && e.id) this.flicker.set(e.id, 0.7);
  }

  // How bright a lamp burns right now (0..1+), beyond its own `level`.
  wobble(l, t, dt) {
    const h = l.seed ?? hashId(l.id), left = this.flicker.get(l.id);
    let k = 1;
    if (l.kind === 'candle') k = 0.8 + 0.2 * Math.sin(t * 11 + h * 40) * Math.sin(t * 7.3 + h * 9) + 0.08 * Math.sin(t * 23);
    else if (l.kind === 'tube') { k = 1 + 0.015 * Math.sin(t * 90); if (h < 0.16) { const q = Math.sin(t * 1.7 + h * 60) * Math.sin(t * 0.53 + h * 11); if (q > 0.62) k = Math.sin(t * 61) > -0.2 ? 0.25 : 1.05; } }
    else if (l.kind === 'arc') k = 1 + 0.05 * Math.sin(t * 47) * Math.sin(t * 31);
    else if (l.kind === 'bulb' || l.kind === 'cage') k = 1 + 0.03 * Math.sin(t * 3 + h * 30);
    if (left > 0) { this.flicker.set(l.id, left - dt); k *= Math.sin(t * 70) * Math.sin(t * 43) > 0 ? 1 : 0.15; }
    return k;
  }

  collect(sim, dt, rect) {
    const list = this.list ||= []; list.length = 0;
    const t = sim.t, dip = this.shared.mood?.dip || 0, near = (x, y, r) => x + r > rect[0] && y + r > rect[1] && x - r < rect[0] + rect[2] && y - r < rect[1] + rect[3];
    sim.lamps.forEach((l, i) => {
      const glow = this.lampGlow[i] ||= [0, 0, 0], k = l.level > 0.01 ? l.level * this.wobble(l, t, dt) * (dip > 0 ? 1 - dip * (Math.sin(t * 23 + hashId(l.id) * 60) > -0.2 ? 0.9 : 0.25) : 1) : 0, cold = hashId(l.id) < 0.6 ? PALETTE.cold : PALETTE.violet;
      for (let j = 0; j < 3; j++) glow[j] = (l.color[j] + (cold[j] - l.color[j]) * l.taken) * k;
      if (!k || !near(l.x, l.y, l.r)) return;
      const p = (POWER[l.kind] ?? 1.5) * (1 - 0.35 * l.taken);
      list.push({ x: l.x, y: l.y, z: 1.1, r: l.r * 1.15, color: glow, intensity: p, aim: l.aim, cone: l.cone < 3 ? l.cone : 0, soft: SOFT[l.kind] ?? 0.2, spin: l.kind === 'red' && l.taken < 0.5 ? t * 4.2 + hashId(l.id) * 6 + 1e-3 : 0, key: l.id, shadow: true });
    });
    for (const n of sim.nests) if (n.awake > 0.01 && near(n.x, n.y, 10)) list.push({ x: n.x, y: n.y, z: 1, r: 2 + 8 * n.awake, color: PALETTE.cold, intensity: n.awake * (1.15 + 0.2 * Math.sin(t * 1.4)), soft: 0.6, key: n.id, shadow: true });
    for (const l of this.frameLights) if (near(l.x, l.y, l.r)) list.push(l);
    this.frameLights = [];
    if (list.length > ROWS * 2) { list.sort((a, b) => (b.intensity ?? 1) * b.r - (a.intensity ?? 1) * a.r); list.length = ROWS * 2; }
    return list;
  }

  // Shadow row for a light, from the cache when it stands still. -1 = no shadow.
  shadowRow(l, row, bodies) {
    if (l.shadow === false || row >= ROWS) return -1;
    let ray = l.key && this.cache.get(l.key);
    if (!ray || ray.x !== l.x || ray.y !== l.y) {
      ray = this.cast(l.x, l.y, l.r, l.key ? ray || new Float32Array(RAYS) : this.scratch, l.key ? 1 : 2); this.casts++;
      if (l.key) { ray.x = l.x; ray.y = l.y; this.cache.set(l.key, ray); }
    }
    const p = this.polarData, base = row * RAYS * 2;
    for (let i = 0; i < RAYS; i++) { p[base + i * 2] = ray[i]; p[base + i * 2 + 1] = FAR; }
    if (l.bodies !== false) this.castBodies(row, l.x, l.y, l.r, bodies);
    return row;
  }

  frame(sim, events, dt, view) {
    const u = this.shared.uniforms, vw = view.w / view.scale, vh = view.h / view.scale;
    this.onEvents(events); this.refreshCells(sim); this.resize(Math.ceil(vw), Math.ceil(vh));
    const d = this.density, rect = [Math.floor((view.x - this.rt.width / d / 2) * d) / d, Math.floor((view.y - this.rt.height / d / 2) * d) / d, this.rt.width / d, this.rt.height / d];
    u.uLightRect.value.set(...rect);
    const list = this.collect(sim, dt, rect), bodies = this.bodies(sim), { pos, col, cone, more } = this.attr;
    let rows = 0; this.casts = 0;
    for (let i = 0; i < list.length; i++) {
      const l = list[i], j = i * 4, k = l.intensity ?? 1, half = l.cone || 0, row = this.shadowRow(l, rows, bodies);
      if (row >= 0) rows++;
      pos[j] = l.x; pos[j + 1] = l.y; pos[j + 2] = l.z ?? 0.9; pos[j + 3] = l.r; col[j] = l.color[0] * k; col[j + 1] = l.color[1] * k; col[j + 2] = l.color[2] * k; col[j + 3] = l.soft ?? 0.2;
      cone[j] = half ? Math.cos(l.aim || 0) : 1; cone[j + 1] = half ? Math.sin(l.aim || 0) : 0; cone[j + 2] = half ? Math.cos(half * 1.12) : -2; cone[j + 3] = half ? Math.cos(half * 0.62) : -2; more[j] = row; more[j + 1] = l.spin || 0;
    }
    if (rows) this.polar.needsUpdate = true;
    this.draw(sim, list.length, rect);
    this.count = list.length;
  }

  draw(sim, count, rect) {
    const { gl, camera } = this, geo = this.lights.mesh.geometry; this.uTaps.value = [1, 2, 3, 3][this.shared.quality];
    geo.instanceCount = count; for (const n of ['aPos', 'aCol', 'aCone', 'aMore']) geo.attributes[n].needsUpdate = true;
    gl.setRenderTarget(this.rt); gl.setClearColor(0, 1); gl.clear(true, false, false);
    if (count) gl.render(this.lights, camera);
    const turns = this.warm || [2, 3, 4, 4][this.shared.quality]; this.warm = 0;
    for (let i = 0; i < turns; i++) { this.uPrev.value = this.pair[0].texture; gl.setRenderTarget(this.pair[1]); gl.render(this.bounce, camera); this.pair.reverse(); }
    this.uPrev.value = this.pair[0].texture;
    this.applyBox.set(rect); this.apply.mesh.geometry.attributes.aBox.needsUpdate = true;
    gl.setRenderTarget(this.rt); gl.render(this.apply, camera);
    const pools = sim.waters.slice(0, 16);
    pools.forEach((w, i) => this.waterBox.set([w.x0, w.level, w.x1 - w.x0, Math.max(0, w.y1 - w.level)], i * 4));
    if (pools.length) { this.water.mesh.geometry.instanceCount = pools.length; this.water.mesh.geometry.attributes.aBox.needsUpdate = true; gl.render(this.water, camera); }
  }

  dispose() { this.rt?.dispose(); this.pair?.forEach((t) => t.dispose()); this.polar.dispose(); this.cells?.dispose(); }
}
