import * as THREE from '../../vendor/three.module.min.js';

// Textures made on the GPU at load: a grunge sheet everything shares, and two wall treatments per theme.
const VERT = 'out vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }';

const TILED_NOISE = /* glsl */ `
precision highp float;
in vec2 vUv;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float pn(vec2 p, vec2 per) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(h21(a), h21(vec2(b.x, a.y)), f.x), mix(h21(vec2(a.x, b.y)), h21(b), f.x), f.y);
}
float pf(vec2 uv, vec2 per, int oct) { float a = 0.5, s = 0.0, n = 0.0; for (int i = 0; i < oct; i++) { s += a * pn(uv * per, per); n += a; per *= 2.0; a *= 0.55; } return s / n; }
`;

// r soft clouds, g fine grain and scratches, b rust blotches, a vertical drips.
const GRUNGE = TILED_NOISE + /* glsl */ `
out vec4 o;
void main() {
  float r = pf(vUv, vec2(4.0), 6);
  vec2 q = vUv + 0.03 * vec2(pf(vUv + 0.3, vec2(6.0), 4), pf(vUv + 0.7, vec2(6.0), 4));
  float b = pf(q, vec2(7.0), 6); b = smoothstep(0.36, 0.78, b * 0.8 + 0.35 * pf(vUv, vec2(34.0), 3));
  float s = 0.0;
  for (int i = 0; i < 5; i++) { float k = float(i); vec2 d = vec2(mix(-3.0, 3.0, h21(vec2(k, 2.0))), 1.0); d = floor(d); vec2 p = vUv * vec2(30.0 + k * 7.0, 3.0 + k); p.x += vUv.y * d.x * 3.0; s = max(s, smoothstep(0.93, 1.0, pn(p + k * 9.0, vec2(30.0 + k * 7.0, 3.0 + k))) * pn(vUv * 8.0 + k, vec2(8.0))); }
  float g = 0.65 * pn(vUv * 256.0, vec2(256.0)) + 0.35 * pn(vUv * 97.0, vec2(97.0));
  float a = pn(vec2(vUv.x * 90.0, vUv.y * 3.0), vec2(90.0, 3.0)) * pn(vec2(vUv.x * 33.0, vUv.y * 5.0), vec2(33.0, 5.0)); a = smoothstep(0.22, 0.75, a) * (0.4 + pn(vUv * vec2(9.0, 6.0), vec2(9.0, 6.0)));
  o = vec4(r, clamp(g * 0.75 + s * 0.6, 0.0, 1.0), b, clamp(a, 0.0, 1.0));
}`;

// Height field of a wall treatment over 12 x 12 units. Returns (height, gap 0..1, id, extra tint).
const PANEL = TILED_NOISE + /* glsl */ `
uniform int uKind;
const float PER = 12.0;
float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float rivets(vec2 e, vec2 along, float step_) { vec2 q = vec2(e.x - 0.085, (fract(along.x / step_ + 0.5) - 0.5) * step_); return smoothstep(0.034, 0.018, length(q)); }
vec4 plates(vec2 p, vec2 size, bool round_) {
  float row = floor(p.y / size.y); p.x += mod(row, 2.0) * size.x * 0.5;
  vec2 id = mod(vec2(floor(p.x / size.x), row), PER / size), f = (fract(p / size) - 0.5) * size, e = size * 0.5 - abs(f);
  float edge = min(e.x, e.y), h = smoothstep(0.0, 0.03, edge) * 0.6;
  h += 0.5 * max(rivets(e.xy, f.yx, 0.25), rivets(e.yx, f.xy, 0.25)) * (round_ ? 1.0 : 0.0);
  h += 0.35 * (pf(p / PER, vec2(9.0), 2) - 0.5);
  return vec4(h, 1.0 - smoothstep(0.0, 0.035, edge), h21(id + 3.1), 0.0);
}
vec4 treat(vec2 p) {
  if (uKind == 0) { // glazed tiles
    vec2 s = vec2(0.375, 0.375), id = mod(floor(p / s), PER / s), f = (fract(p / s) - 0.5) * s; float d = -box(f, s * 0.5 - 0.012, 0.03), k = h21(id);
    float crack = k > 0.955 ? smoothstep(0.02, 0.0, abs(f.x * (0.6 + k) + f.y * 0.7 + 0.03 * sin(f.y * 40.0))) : 0.0, gone = h21(id + 7.7) > 0.985 ? 1.0 : 0.0;
    float h = smoothstep(0.0, 0.03, d) * 0.8 + (h21(id + 1.3) - 0.5) * 0.12 * (f.x + f.y) * 6.0;
    return vec4(mix(h, 0.1 + 0.2 * pn(p * 16.0, vec2(PER * 16.0)), gone), max(1.0 - smoothstep(-0.004, 0.012, d), max(crack, gone * 0.8)), k, gone);
  }
  if (uKind == 1) return plates(p, vec2(2.0, 3.0), true);
  if (uKind == 2) { // upright boards
    float s = 0.4, id = mod(floor(p.x / s), PER / s), f = (fract(p.x / s) - 0.5) * s, e = s * 0.5 - abs(f), y = p.y + h21(vec2(id, 4.0)) * 3.0;
    float grain = pn(vec2(p.x * 40.0, p.y * 1.0) + id * 5.0, vec2(PER * 40.0, PER)), butt = smoothstep(0.02, 0.0, abs(fract(y / 3.0) - 0.5) * 3.0 - 0.0);
    return vec4(smoothstep(0.0, 0.035, e) * 0.8 + grain * 0.16, max(1.0 - smoothstep(0.0, 0.03, e), butt), h21(vec2(id, 9.0)), grain);
  }
  if (uKind == 3) { // corrugated steel
    float w = sin(p.x / 0.5 * 6.2831853), seam = smoothstep(0.05, 0.0, abs(fract(p.y / 3.0) - 0.5) * 3.0);
    return vec4(smoothstep(-0.55, 0.55, w) * 1.3 + seam * 0.4, smoothstep(0.35, -0.9, w) * 0.55, h21(vec2(floor(p.x / 3.0), floor(p.y / 3.0))), seam);
  }
  if (uKind == 4) { // painted panels with a moulding
    vec2 s = vec2(1.5, 3.0), id = mod(floor(p / s), PER / s), f = (fract(p / s) - 0.5) * s; float d = -box(f, s * 0.5, 0.0), m = -box(f, s * 0.5 - 0.2, 0.05);
    float h = smoothstep(0.0, 0.025, d) * 0.5 + 0.45 * smoothstep(0.05, 0.0, abs(m)) - 0.12 * step(0.0, m);
    return vec4(h, max(1.0 - smoothstep(0.0, 0.025, d), 0.6 * smoothstep(0.03, 0.0, abs(m - 0.045))), h21(id), 0.0);
  }
  if (uKind == 6) { // plating with welded stiffeners
    vec4 b = plates(p, vec2(3.0, 3.0), false); float x = abs(fract(p.x / 1.5) - 0.5) * 1.5, y = abs(fract(p.y / 3.0 + 0.5) - 0.5) * 3.0;
    float v = smoothstep(0.075, 0.06, x), hz = smoothstep(0.1, 0.085, y), hole = smoothstep(0.05, 0.065, length(vec2(x, (fract(p.y / 0.75) - 0.5) * 0.75))) ;
    b.x += max(v * mix(0.3, 1.0, hole), hz * 1.1) * 1.4; b.y = max(b.y, max(smoothstep(0.14, 0.075, x) * (1.0 - v), smoothstep(0.18, 0.1, y) * (1.0 - hz)) * 0.75); b.y = max(b.y, v * (1.0 - hole));
    return b;
  }
  if (uKind == 7) { // rock
    float a = pf(p / PER, vec2(5.0, 9.0), 6), r = 1.0 - abs(pf(p / PER + 0.1 * a, vec2(7.0, 13.0), 5) * 2.0 - 1.0), c = pf(p / PER, vec2(40.0), 3);
    return vec4(a * 3.2 + r * r * 2.2 + c * 0.5, smoothstep(0.55, 0.2, a * 0.5 + r * 0.4) , a, c);
  }
  // quilted padding
  vec2 q = vec2(p.x + p.y, p.x - p.y) / 0.75, f = abs(fract(q) - 0.5), id = floor(q); float e = 0.5 - max(f.x, f.y), b = smoothstep(0.07, 0.03, length(fract(q + 0.5) - 0.5));
  return vec4(sqrt(clamp(e * 2.0, 0.0, 1.0)) * 0.7 + b * 0.3, (1.0 - smoothstep(0.0, 0.09, e)) * 0.45, 0.5, b);
}`;

// Pass 1: normal xy, hollow, id.  Pass 2: tint, bare/rust hint, gloss, height.
const PANEL_NORMAL = PANEL + /* glsl */ `
uniform float uTexel; out vec4 o;
void main() {
  vec2 p = vUv * PER; float e = uTexel * PER; vec4 c = treat(p);
  float dx = treat(p + vec2(e, 0)).x - treat(p - vec2(e, 0)).x, dy = treat(p + vec2(0, e)).x - treat(p - vec2(0, e)).x;
  vec2 n = -vec2(dx, dy) * 0.05 / (2.0 * e); n /= sqrt(1.0 + dot(n, n));
  o = vec4(n * 0.5 + 0.5, c.y, c.z);
}`;
const PANEL_ALBEDO = PANEL + /* glsl */ `
out vec4 o;
void main() {
  vec2 p = vUv * PER; vec4 c = treat(p);
  float cloud = pf(vUv, vec2(5.0), 5), grain = pn(vUv * 512.0, vec2(512.0)), k = c.z;
  float tint = 0.78 + 0.22 * k + (cloud - 0.5) * 0.35, gloss = 0.35, hint = clamp(c.y * 0.5 + smoothstep(0.55, 0.8, cloud + 0.25 * pf(vUv, vec2(31.0), 3) - 0.12), 0.0, 1.0);
  if (uKind == 0) { tint = 0.86 + 0.16 * k; gloss = mix(0.85, 0.15, c.y); hint = max(c.y * 0.35, c.w); }
  if (uKind == 2) { tint = 0.55 + 0.5 * k + 0.35 * (c.w - 0.5); gloss = 0.45; hint = c.y * 0.3; }
  if (uKind == 7) { tint = 0.5 + 0.7 * c.z + 0.3 * c.w; gloss = 0.25; hint = 0.0; }
  if (uKind == 8) { tint = 0.85 + 0.2 * cloud; gloss = 0.3; hint = 0.0; }
  tint += (grain - 0.5) * 0.07;
  o = vec4(clamp(tint * 0.7, 0.0, 1.0), hint, gloss, clamp(c.x * 0.4, 0.0, 1.0));
}`;

export const WALL = { TILES: 0, PLATES: 1, BOARDS: 2, CORR: 3, MOULDED: 4, FRAMES: 6, ROCK: 7, PADDED: 8 };

export class Baker {
  constructor(gl) {
    this.gl = gl; this.camera = new THREE.Camera(); this.scene = new THREE.Scene(); this.panels = new Map(); this.done = [];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0]), 3));
    this.mesh = new THREE.Mesh(g); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    this.grunge = this.draw(GRUNGE, {}, 512);
  }
  draw(fragmentShader, uniforms, size) {
    const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
    const job = { rt, fragmentShader, uniforms }; this.done.push(job); this.render(job);
    return rt.texture;
  }
  render({ rt, fragmentShader, uniforms }) {
    this.mesh.material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.gl.setRenderTarget(rt); this.gl.render(this.scene, this.camera); this.gl.setRenderTarget(null); this.mesh.material.dispose();
  }
  // After a lost context the textures are blank: draw them again.
  again() { for (const job of this.done) this.render(job); }
  // Only the walls of this deck stay in memory: nine kinds would be a hundred megabytes, and they are drawn in a moment.
  keep(kinds, size) {
    for (const [key, p] of this.panels) if (!kinds.some((k) => key === k + ':' + size)) { this.panels.delete(key); this.done = this.done.filter((job) => { const old = job.rt.texture === p.a || job.rt.texture === p.n; if (old) job.rt.dispose(); return !old; }); }
  }
  // { a: tint/hint/gloss/height, n: normal/hollow/id } for one of WALL.
  panel(kind, size = 1024) {
    const key = kind + ':' + size;
    if (!this.panels.has(key)) { const uniforms = { uKind: { value: kind }, uTexel: { value: 1 / size } }; this.panels.set(key, { a: this.draw(PANEL_ALBEDO, uniforms, size), n: this.draw(PANEL_NORMAL, uniforms, size) }); }
    return this.panels.get(key);
  }
}
