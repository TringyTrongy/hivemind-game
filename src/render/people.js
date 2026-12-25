// Draws the crew: one instanced mesh for each kind on screen, bent by bones kept in a texture.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp } from '../config.js';
import { LIGHT_GLSL, NOISE_GLSL } from './glsl.js';
import { KINDS, VAR, B } from './crew-shapes.js';
import { Puppet } from './crew-anim.js';

const BONES = 16, COLS = BONES * 3 + 5, ROWS = 64;
const SKIN = [[0.78, 0.52, 0.40], [0.70, 0.45, 0.33], [0.60, 0.37, 0.25], [0.46, 0.27, 0.17], [0.33, 0.185, 0.115], [0.22, 0.125, 0.08], [0.82, 0.58, 0.47], [0.66, 0.44, 0.29]];
const HAIR = [[0.035, 0.028, 0.025], [0.09, 0.05, 0.03], [0.20, 0.11, 0.05], [0.42, 0.27, 0.12], [0.36, 0.13, 0.05], [0.33, 0.33, 0.33], [0.06, 0.045, 0.04]];
const GREY = [0.62, 0.62, 0.60], WHITE_HAIR = [0.85, 0.85, 0.83];
const HAT = { hand: [0.55, 0.85], cook: [0.55, 0.95], tech: [0.5, 0.8], operator: [0, 0], guard: [0, 0], burner: [0, 0], suit: [0, 0], diver: [0, 0], officer: [0, 0], captain: [0, 0] };

const VERT = /* glsl */ `
uniform sampler2D uBones;
attribute vec3 aCol; attribute vec4 aMat, aBone; attribute float aRow;
varying vec3 vPos, vNor, vCol, vBind; varying vec4 vMat; varying vec4 vWear; varying vec4 vLampCol; varying float vGlow;
vec4 tex(int c) { return texelFetch(uBones, ivec2(c, int(aRow + 0.5)), 0); }
void main() {
  vec4 skin = tex(${BONES * 3}), tint = tex(${BONES * 3 + 1}), hair = tex(${BONES * 3 + 2}), more = tex(${BONES * 3 + 3}); vLampCol = tex(${BONES * 3 + 4});
  int need = int(aMat.w + 0.5), have = int(hair.w + 0.5); float worn = need == 0 || (need & have) != 0 ? 1.0 : 0.0;
  vec4 p = vec4(position + normal * vLampCol.w * (aBone.x > 1.5 && aBone.x < 2.5 ? 0.3 : 1.0), 1.0);
  int a = int(aBone.x + 0.5) * 3, b = int(aBone.y + 0.5) * 3; float w = aBone.z;
  vec4 r0 = mix(tex(a), tex(b), w), r1 = mix(tex(a + 1), tex(b + 1), w), r2 = mix(tex(a + 2), tex(b + 2), w);
  vec3 q = vec3(dot(r0, p), dot(r1, p), dot(r2, p)) , n = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));
  int slot = int(aMat.x + 0.5);
  vCol = aCol * (slot == 1 ? skin.rgb : slot == 2 ? tint.rgb : slot == 3 ? hair.rgb : vec3(1.0));
  vMat = aMat; vBind = position; vPos = q; vNor = n; vGlow = aBone.w; vWear = vec4(skin.w, tint.w, more.z, more.w);
  vMat.w = more.x; // lamp level
  gl_Position = projectionMatrix * viewMatrix * vec4(q * worn, 1.0);
  if (worn < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
${LIGHT_GLSL}
${NOISE_GLSL}
uniform float uTime;
varying vec3 vPos, vNor, vCol, vBind; varying vec4 vMat; varying vec4 vWear; varying vec4 vLampCol; varying float vGlow;
void main() {
  float slot = vMat.x, gone = vWear.x, host = vWear.y, dead = vWear.z, seed = vWear.w;
  vec2 world = vec2(vPos.x, -vPos.y); vec3 n = normalize(vNor), col = vCol;
  // Cloth hangs in folds; oilskin shines along them.
  float side = atan(vBind.z, vBind.x + 0.02), fold = 0.0;
  if (slot > 1.5 && slot < 2.5) { float k = vnoise(vec2(side * 2.6 + seed * 9.0, vBind.y * 9.0 + sin(side * 3.0) * 1.2)); fold = k - 0.5; n = normalize(n + vec3(fold * 0.45, (vnoise(vec2(side * 3.0, vBind.y * 13.0 + 4.0)) - 0.5) * 0.5, 0.0)); col *= 0.86 + 0.28 * k; }
  // Old metal: pitted, green in the hollows, bright where hands and doorways rub it.
  if (slot < 0.5 && vMat.z > 0.45) { float k = vnoise(vBind.xy * 7.0 + vBind.z * 5.0) * 0.6 + vnoise(vBind.zy * 19.0 + vBind.x * 11.0) * 0.4; col *= 0.55 + 0.9 * k; col = mix(col, vec3(0.05, 0.10, 0.085), smoothstep(0.52, 0.30, k) * 0.55); n = normalize(n + (k - 0.5) * 0.35); }
  if (dead > 0.0) col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.62, 0.70, 0.78), dead * 0.62);
  vec3 light = lightAt(world), c = shade(world, n, col, vMat.y, vMat.z);
  // A thin edge of whatever light there is keeps them readable against a dark wall.
  float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0); c += (light * 0.42 + uAmbient * 0.5) * rim * mix(vec3(1.0), col, 0.4) * (0.5 + 0.5 * vMat.y);
  c += (col + 0.03) * uAmbient * 1.7 * (0.35 + 0.65 * smoothstep(-0.7, 0.9, n.y + 0.5 * n.z));
  if (slot > 0.5 && slot < 1.5) c += light * col * vec3(0.30, 0.10, 0.05) * (1.0 - n.z) * 0.8 * (1.0 - host); // skin lets light through
  vec3 cold = mix(vec3(0.25, 0.85, 1.0), vec3(0.60, 0.42, 1.0), 0.35);
  if (slot > 3.5 && slot < 4.5) c = mix(c, vec3(0.75, 0.95, 1.0) * (1.9 + 0.5 * sin(uTime * 1.7 + seed * 20.0)), host);
  if (slot > 4.5 && slot < 5.5) c += mix(vec3(1.0, 0.92, 0.74), vec3(0.45, 0.85, 1.0), host) * vMat.w * 5.0;
  if (slot > 5.5 && slot < 6.5) c = mix(c, col * mix(1.0, 0.12, dead), 0.75) * (vGlow * 1.5 + 0.1) + pow(max(0.0, n.y * 0.6 + n.x * 0.3 + 0.35), 14.0) * light;
  if (slot > 6.5) c = mix(col, cold, host) * (1.4 + 0.4 * sin(uTime * 3.0 + seed * 9.0)) * (1.0 - dead);
  // The strand sits at the nape. Cold spreads from it under the skin.
  if (host > 0.01) { vec3 d = vBind - vec3(-0.10, 1.52, 0.0); float nape = exp(-dot(d, d) * 90.0); c += host * vec3(0.55, 0.38, 1.0) * nape * (1.0 + 0.4 * sin(uTime * 2.3 + seed * 11.0)); c = mix(c, c * vec3(0.78, 0.95, 1.12) + rim * cold * 0.10, host * 0.7); }
  c += vLampCol.rgb * (0.10 + 0.6 * rim);
  if (gone > 0.0) { // taken: the body turns to light from the outside in
    float g = vnoise(vBind.xy * 9.0 + seed * 7.0) * 0.6 + vnoise(vBind.zy * 21.0) * 0.4, k = gone * gone * 1.25 - g;
    if (k > 0.12) discard;
    c = mix(c, vec3(0.55, 0.92, 1.0) * (0.5 + 0.9 * n.z), min(1.0, gone * 2.5) * 0.85) + smoothstep(-0.16, 0.12, k) * vec3(0.7, 0.95, 1.2) * 2.4;
  }
  gl_FragColor = vec4(c, 1.0);
}`;

export class People {
  constructor(shared) {
    this.shared = shared; this.group = new THREE.Group(); this.kinds = new Map(); this.puppets = new Map();
    this.data = new Float32Array(COLS * ROWS * 4);
    this.tex = new THREE.DataTexture(this.data, COLS, ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.material = new THREE.ShaderMaterial({ uniforms: { ...shared.uniforms, uBones: { value: this.tex } }, vertexShader: VERT, fragmentShader: FRAG });
  }
  setLevel(sim) { this.puppets.clear(); for (const h of sim.humans) this.meshFor(KINDS[h.kind] ? h.kind : 'hand'); } // model and compile before play, not during

  meshFor(kind) {
    let m = this.kinds.get(kind); if (m) return m;
    const g = KINDS[kind]().build(), geo = new THREE.InstancedBufferGeometry(); geo.index = g.index; geo.attributes = g.attributes;
    const rows = new THREE.InstancedBufferAttribute(new Float32Array(ROWS), 1); rows.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aRow', rows);
    m = new THREE.Mesh(geo, this.material); m.frustumCulled = false; this.kinds.set(kind, m); this.group.add(m);
    return m;
  }

  // Skin, hair, hat, height and build come from the id, so that everybody stays themselves.
  dress(p, h) {
    const r = (n) => { const s = Math.sin((p.seed + n * 0.137) * 9871.3) * 43758.5; return s - Math.floor(s); }, age = r(3), kind = p.kind;
    p.skin = SKIN[Math.floor(r(1) * SKIN.length)]; p.hair = kind === 'captain' ? WHITE_HAIR : age > 0.82 ? GREY : HAIR[Math.floor(r(2) * HAIR.length)];
    const style = r(4), hats = HAT[kind] || [0, 0], hat = r(5); let bits = style < 0.45 ? VAR.A : style < 0.65 ? VAR.B : style < 0.87 ? VAR.C : VAR.D;
    if (style < 0.45 || style >= 0.87) { const f = r(6); if (f < 0.32) bits |= VAR.BEARD | VAR.MOUSTACHE; else if (f < 0.45) bits |= VAR.MOUSTACHE; }
    if (kind === 'captain') bits = VAR.C;
    p.hatBit = hat < hats[0] ? 256 : hat < hats[1] ? 512 : 0; p.bits = bits | VAR.HANDS;
    const v = 0.88 + 0.24 * r(7), w = (r(8) - 0.5) * 0.10; p.tint = [v * (1 + w), v, v * (1 - w)];
    p.tall = kind === 'suit' || kind === 'diver' ? 1 : 0.93 + 0.12 * r(9); p.girth = kind === 'suit' ? 0 : (r(10) - 0.35) * 0.026;
  }

  frame(sim, events, dt, view) {
    const hw = view.w / view.scale / 2 + 2.5, hh = view.h / view.scale / 2 + 3, t = this.shared.uniforms.uTime.value;
    for (const m of this.kinds.values()) m.geometry.instanceCount = 0;
    let row = 0;
    for (const h of sim.humans) {
      if (h.gone) { this.puppets.delete(h.id); continue; }
      let p = this.puppets.get(h.id); if (!p) { this.puppets.set(h.id, (p = new Puppet(h))); this.dress(p, h); }
      const near = Math.abs(h.x - view.x) < hw && Math.abs(h.y - 1 - view.y) < hh;
      if (!near) { this.lamp(h, p); continue; }
      if (row >= ROWS) break;
      p.step(sim, h, dt, t); this.write(row, h, p);
      const m = this.meshFor(KINDS[h.kind] ? h.kind : 'hand'), g = m.geometry; g.attributes.aRow.array[g.instanceCount++] = row++; g.attributes.aRow.needsUpdate = true;
      this.lamp(h, p);
    }
    this.tex.needsUpdate = true;
  }

  // Bones in world space: height scale, lift, place.
  write(row, h, p) {
    const d = this.data, k = p.tall, x = h.x + p.shiftX, y = -h.y + p.lift * k, z = p.pose === 'held' || p.pose === 'eaten' ? 0 : (p.seed - 0.5) * 0.5; let o = row * COLS * 4;
    for (const m of p.mats) { d[o] = m[0] * k; d[o + 1] = m[1] * k; d[o + 2] = m[2] * k; d[o + 3] = m[3] * k + x; d[o + 4] = m[4] * k; d[o + 5] = m[5] * k; d[o + 6] = m[6] * k; d[o + 7] = m[7] * k + y; d[o + 8] = m[8] * k; d[o + 9] = m[9] * k; d[o + 10] = m[10] * k; d[o + 11] = m[11] * k + z; o += 12; }
    const put = (a, b, c, e) => { d[o++] = a; d[o++] = b; d[o++] = c; d[o++] = e; }, gun = h.weapon && h.pose !== 'sleep' && h.pose !== 'sit' && (h.weapon !== 'pistol' || h.pose === 'aim' || h.pose === 'shoot') ? VAR.GUN : 0, hat = h.pose === 'sleep' ? 0 : p.hatBit;
    put(...p.skin, p.gone); put(...p.tint, p.host); put(...p.hair, p.bits | gun | hat); put(h.lampOn ? 1 : 0, h.fear || 0, p.dark, p.seed);
    const f = clamp((h.flash || 0), 0, 1) * 0.25; put(f, f * 0.7, f * 0.35, p.girth);
  }

  // Where something on a bone is in the world (x, y down).
  point(h, p, bone, x, y, z) { const m = p.mats[bone], k = p.tall; return [(m[0] * x + m[1] * y + m[2] * z + m[3]) * k + h.x + (p.shiftX || 0), h.y - (m[4] * x + m[5] * y + m[6] * z + m[7] + p.lift) * k]; }

  lamp(h, p) {
    if (!h.lampOn || h.gone) return;
    const s = h.kind === 'suit', a = h.aim; // the cone they see with
    const [x, y] = p.placed ? this.point(h, p, B.HEAD, s ? 0.22 : 0.18, s ? 2.27 : 1.695, 0) : [h.x, h.y - h.h];
    this.shared.addLight({ x, y, color: h.host && !h.diver ? [0.35, 0.85, 1] : s ? [1, 0.80, 0.5] : [1, 0.92, 0.74], r: h.diver ? 15 : s ? 14 : 9, cone: h.diver ? 0.5 : 0.42, aim: a, intensity: h.diver ? 4 : s ? 2.6 : 1.0, soft: 0.12, z: 0.7, bodies: false });
  }

  dispose() { this.tex.dispose(); this.material.dispose(); for (const m of this.kinds.values()) m.geometry.dispose(); }
}
