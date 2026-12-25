import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL } from './glsl.js';

// uInfo covers the level, 4 texels per unit: r signed distance to the nearest wall (+ in the open), g walking distance to the nearest nest, b open sky, a rain reaches here.
export const INFO_GLSL = /* glsl */ `
uniform sampler2D uInfo; uniform vec2 uLevelSize; uniform vec4 uNests[8];
vec4 infoAt(vec2 w) { return texture2D(uInfo, vec2(w.x / uLevelSize.x, w.y / uLevelSize.y)); }
`;

// Living growth around awake nests: roots that thin out with distance, a dark skin between them, small lights under it.
// Returns the cover (0..1) and its own light in `glow`.
const GROWTH_GLSL = /* glsl */ `
float gnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1, 0), vec2(12.99, 78.23)), dot(i + vec2(0, 1), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 4375.85); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float growth(vec2 w, vec2 uv, float dist, out vec3 glow) {
  float reach = 0.0; glow = vec3(0.0); // dist leads to the nearest nest, which may be asleep: another one that is awake must be near by itself
  for (int i = 0; i < 8; i++) { if (uNests[i].z <= 0.0) continue; vec2 d = w - uNests[i].xy; reach = max(reach, uNests[i].z * 10.5 - max(dist, length(d) * 0.95)); }
  if (reach <= 0.0) return 0.0;
  float near = clamp(reach / 10.0, 0.0, 1.0); vec2 q = uv * 0.9 + 0.55 * vec2(gnoise(uv * 1.3 + 3.0), gnoise(uv * 1.3 + 9.0)); float grain = texture2D(uGrunge, uv * 0.5).r;
  float a = abs(gnoise(q) - 0.5), b = abs(gnoise(q * 2.3 + 5.0) - 0.5), c = abs(gnoise(q * 5.1 + 11.0) - 0.5);
  float width = 0.022 + 0.11 * near * near, root = smoothstep(width, width * 0.35, a), twig = smoothstep(width * 0.8, width * 0.2, b) * smoothstep(0.1, 0.5, near), hair = smoothstep(0.05, 0.0, c) * smoothstep(0.3, 0.8, near);
  float skin = smoothstep(0.75 - near * 0.65, 0.95 - near * 0.65, gnoise(uv * 0.8 + 20.0) * 0.7 + grain * 0.3), core = smoothstep(width * 0.35, 0.0, a) + 0.5 * smoothstep(width * 0.3, 0.0, b) * twig;
  float pulse = 0.5 + 0.5 * sin(dist * 1.1 - uTime * 1.7 + grain * 2.0); vec2 cell = floor(uv * 5.0), f = fract(uv * 5.0) - 0.5; float h = fract(sin(dot(cell, vec2(41.3, 289.1))) * 4583.3), bud = step(0.8, h) * smoothstep(0.17, 0.05, length(f - 0.5 * vec2(h - 0.9, fract(h * 37.0) - 0.5))) * smoothstep(0.1, 0.4, near) * max(skin, root);
  float cover = max(max(root, twig * 0.9), max(skin * 0.85, hair * 0.5)) * smoothstep(0.0, 0.12, near);
  vec3 hue = mix(vec3(0.34, 0.22, 0.95), vec3(0.08, 0.62, 0.95), smoothstep(0.1, 0.65, near));
  glow = cover * hue * (core * (0.10 + 0.42 * pulse) * (0.4 + near) + (root + twig * 0.6) * 0.07 + skin * 0.022 + bud * (0.35 + 0.75 * pulse)) + hue * bud * 0.1;
  return cover;
}
`;

const SURFACE_GLSL = /* glsl */ `
uniform sampler2D uGrunge; uniform float uTime;
${LIGHT_GLSL}
${INFO_GLSL}
${GROWTH_GLSL}
// Like shade(), for things behind the play plane: \`lift\` 0..1 turns the light toward the viewer with depth.
vec3 lit(vec2 w, vec3 n, vec3 v, vec3 alb, float gloss, float metal, float lift) {
  vec2 uv = lightUv(w); vec3 c = texture2D(uLightColor, uv).rgb, d = texture2D(uLightDir, uv).rgb;
  float lum = max(dot(c, vec3(0.299, 0.587, 0.114)), 1e-4), focus = clamp(length(d) / lum, 0.0, 1.0);
  vec3 l = normalize(d + vec3(0.0, 0.0, lum * lift * 0.7 + 1e-4));
  float wrap = mix(0.55, max(dot(n, l) * 0.88 + 0.12, 0.0), focus);
  vec3 h = normalize(l + v); float p = mix(5.0, 120.0, gloss * gloss), nh = max(dot(n, h), 0.0);
  float spec = min(pow(nh, p) * (p + 6.0) * 0.03 * gloss * focus, 1.4), rim = pow(1.0 - max(dot(n, v), 0.0), 4.0) * gloss * 0.35;
  vec3 tint = mix(vec3(0.9), alb * 2.2, metal);
  return alb * (1.0 - metal * 0.55) * (c * wrap + uAmbient * (0.8 + 0.3 * n.y)) + tint * c * (spec + rim);
}
vec3 bump(vec3 n, vec3 p, float h) {
  vec3 px = dFdx(p), py = dFdy(p); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
  if (abs(det) < 1e-12) return n;
  return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2));
}
`;

const UBER_VERT = /* glsl */ `
attribute vec4 aMat, aFace;
varying vec3 vP, vW, vN, vC; varying vec4 vFace; varying vec3 vMat; flat varying int vKind;
#ifdef LAMP
attribute vec3 aLamp; uniform sampler2D uLamps; varying vec3 vLampGlow;   // aLamp = index, pivot x, pivot y (gl)
#endif
void main() {
  vec3 p = position, n = normal;
  #ifdef LAMP
    int i = int(aLamp.x + 0.5); vec4 a = texelFetch(uLamps, ivec2(i, 0), 0), b = texelFetch(uLamps, ivec2(i, 1), 0); vLampGlow = a.rgb;
    float s = sin(b.x), c = cos(b.x); vec2 q = p.xy - aLamp.yz; p.xy = aLamp.yz + vec2(c * q.x + s * q.y, -s * q.x + c * q.y); n.xy = vec2(c * n.x + s * n.y, -s * n.x + c * n.y);
  #endif
  vec4 w = modelMatrix * vec4(p, 1.0); vP = p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
  vC = color * color; vFace = aFace; vMat = aMat.yzw; vKind = int(aMat.x * 32.0 + 0.5);
  gl_Position = projectionMatrix * viewMatrix * w;
}`.replace('attribute vec4 aMat', 'attribute vec3 color; attribute vec4 aMat');

const UBER_FRAG = SURFACE_GLSL + /* glsl */ `
uniform sampler2D uPrint; uniform vec4 uBody; uniform vec3 uGlow, uOutside; uniform float uRust, uFlash;
varying vec3 vP, vW, vN, vC; varying vec4 vFace; varying vec3 vMat; flat varying int vKind;
#ifdef LAMP
varying vec3 vLampGlow;
#endif
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW), an = abs(n), alb = vC, emit = vec3(0.0);
  if (dot(n, v) < 0.0) n = -n;
  vec2 uv = an.z > 0.6 ? vP.xy : an.y > 0.6 ? vP.xz : vP.zy, w = vec2(vW.x, -vW.y);
  float gloss = vMat.x, metal = 0.0, seed = vMat.z, h = 0.0;
  vec4 a = texture2D(uGrunge, uv * 0.17 + seed), b = texture2D(uGrunge, uv * 0.73 + seed * 3.0);
  float edge = min(min(vFace.x, vFace.z - vFace.x), min(vFace.y, vFace.w - vFace.y)), worn = smoothstep(0.05, 0.0, edge + (b.r - 0.5) * 0.09);
  vec3 glowing = uGlow;
  #ifdef LAMP
    glowing *= vLampGlow;
  #endif
  if (vKind == 6) { gl_FragColor = vec4(vC * (vMat.y * 8.0) * glowing + lit(w, n, v, vC * 0.2, 0.5, 0.0, 0.3), 1.0); return; }
  if (vKind == 0 || vKind == 13 || vKind == 14) {            // paint over steel
    float pattern = 0.0;
    if (vKind == 13) { vec2 q = uv * 5.0; vec2 f = fract(q) - 0.5; float o = mod(floor(q.x) + floor(q.y), 2.0) * 2.0 - 1.0; vec2 r = vec2(f.x + f.y * o, f.y - f.x * o) * 0.707; pattern = smoothstep(0.13, 0.06, abs(r.y)) * smoothstep(0.42, 0.34, abs(r.x)); h += pattern * 0.012; }
    if (vKind == 14) { pattern = sin(uv.x * 25.13); h += smoothstep(-0.6, 0.6, pattern) * 0.05; alb *= 0.72 + 0.28 * smoothstep(-0.8, 0.2, pattern); }
    float chip = smoothstep(0.55, 0.68, a.b * 0.62 * uRust + b.b * 0.22 + worn * 0.42), rust = smoothstep(0.38, 0.75, a.b * 0.7 * uRust + b.b * 0.25 + worn * 0.3);
    alb *= 0.72 + 0.5 * a.r; alb *= 1.0 - 0.4 * a.a * (1.0 - an.y);
    vec3 rusty = mix(vec3(0.16, 0.055, 0.018), vec3(0.055, 0.022, 0.012), b.r);
    alb = mix(alb, rusty, rust * 0.75 * min(1.0, uRust + 0.3)); alb = mix(alb, vec3(0.3, 0.29, 0.27), worn * (1.0 - rust * 0.7) * 0.55); metal = worn * 0.7;
    gloss = mix(gloss, 0.22, max(chip, rust)); h += (b.r * 0.012 - chip * 0.012); if (vKind == 13) { alb = mix(alb, vec3(0.25), pattern * 0.35); gloss += pattern * 0.25; }
  } else if (vKind == 1) { alb *= 0.65 + 0.6 * a.r; alb = mix(alb, vec3(0.1, 0.045, 0.02), smoothstep(0.5, 0.8, a.b * uRust) * 0.6); alb += worn * 0.12; metal = 0.75; gloss *= 0.7 + 0.5 * b.g; h += b.g * 0.004; }
  else if (vKind == 2) { alb = mix(vec3(0.2, 0.07, 0.02), vec3(0.06, 0.024, 0.014), a.r + (b.r - 0.5) * 0.5) * (0.6 + b.g * 0.7); gloss = 0.12; h += b.r * 0.03; }
  else if (vKind == 3) { vec2 q = vFace.z > vFace.w ? uv.yx : uv; float grain = texture2D(uGrunge, vec2(q.x * 1.7, q.y * 0.16) + seed).r, line = texture2D(uGrunge, vec2(q.x * 5.0, q.y * 0.3) + seed).g; alb *= 0.5 + 0.7 * grain + 0.25 * line; alb = mix(alb, alb * 1.7 + 0.02, worn * 0.6); alb *= 1.0 - 0.4 * smoothstep(0.55, 0.8, a.b); h += grain * 0.012; }
  else if (vKind == 4) { float weave = sin(uv.x * 190.0) * sin(uv.y * 190.0); alb *= 0.75 + 0.4 * a.r + 0.05 * weave; gloss = 0.04; h += a.r * 0.05; }
  else if (vKind == 5) { alb *= 0.9 + 0.2 * a.r; gloss = max(gloss, 0.75) * (0.8 + 0.3 * b.r); }
  else if (vKind == 7) { float k = texture2D(uPrint, vFace.xy).a; vec3 ink = texture2D(uPrint, vFace.xy).rgb; k *= smoothstep(0.75, 0.55, b.b * 0.6 + a.b * 0.5 * uRust); if (k < 0.35) discard; alb = ink * ink * vC * (0.7 + 0.5 * a.r); }
  else if (vKind == 8) { alb *= 0.8 + 0.4 * b.r; gloss = 0.3; }
  else if (vKind == 9) { float k = texture2D(uGrunge, uv * 0.4).r; h += (a.r * 0.5 + k * 0.25 + b.r * 0.06); alb *= 0.35 + 1.1 * a.r * (0.5 + k); gloss = 0.3; }
  else if (vKind == 10) { float y = vFace.y / vFace.w, bub = 0.0; for (int i = 0; i < 3; i++) { float k = float(i); vec2 q = vec2(uv.x * (5.0 + k * 3.0) + k * 1.7, uv.y * (3.0 + k) - uTime * (0.5 + k * 0.25)); vec2 id = floor(q); vec2 f = fract(q) - 0.5; float r = fract(sin(dot(id, vec2(12.98, 78.2))) * 43758.5); bub += step(0.8, r) * smoothstep(0.12, 0.05, abs(length(f - (r - 0.9) * 2.0) - 0.12)); }
    float caustic = texture2D(uGrunge, uv * 0.35 + vec2(uTime * 0.02, -uTime * 0.03)).r; emit = vC * (vMat.y * 3.0) * (0.35 + 0.9 * pow(y, 1.6) + (caustic - 0.5) * 0.9 + bub * 0.5) * glowing; alb *= 0.3; gloss = 0.9; }
  else if (vKind == 11) { vec2 q = vFace.xy / vFace.zw; float row = floor(q.y * 9.0), len = fract(sin(row * 12.7 + seed * 91.0 + floor(uTime * 0.7 + row * 0.37)) * 4375.5), wave = smoothstep(0.05, 0.0, abs(q.y - 0.5 - 0.25 * sin(q.x * 9.0 + uTime * 2.5) * sin(q.x * 31.0 + seed * 7.0 - uTime)));
    float pic = seed > 0.5 ? step(q.x, len * 0.9) * step(0.35, fract(q.y * 9.0)) * step(0.05, q.x) : wave; emit = vC * vMat.y * (0.12 + pic * 2.6) * (0.85 + 0.15 * sin(q.y * 160.0)) * glowing; alb = vec3(0.02); gloss = 0.9; }
  else if (vKind == 12) { alb *= 0.7 + 0.5 * a.r; alb = mix(alb, vec3(0.05, 0.09, 0.07), smoothstep(0.55, 0.8, b.b) * 0.6); metal = 0.9; gloss = 0.75 - 0.3 * b.r; }
  else if (vKind == 15) { float r = 1.0 - max(dot(n, v), 0.0); emit = vC * vMat.y * (0.25 + 2.0 * r * r + smoothstep(0.05, 0.0, abs(a.r - 0.5)) * (1.0 + sin(uTime * 1.6 + vP.y * 2.0))) * glowing; float near = distance(w, uBody.xy); emit *= 0.36 + 0.95 * uBody.z * exp(-near * near / 90.0) * (0.7 + 0.5 * sin(near * 0.9 - uTime * 3.0)); alb *= 0.15; gloss = 0.85; }
  else if (vKind == 16) {                                     // glass with the night behind it: clouds far away, drops running down
    vec2 far = vW.xy * 0.03 - v.xy / max(v.z, 0.3) * 0.9; float cloud = texture2D(uGrunge, far * 0.35 + vec2(uTime * 0.0025, 0.0)).r, low = smoothstep(0.5, -0.5, vFace.y / vFace.w - 0.35);
    float run = texture2D(uGrunge, vec2(uv.x * 0.9 + seed, uv.y * 0.12 + uTime * 0.03)).a, bead = smoothstep(0.86, 0.95, texture2D(uGrunge, uv * 1.3 + run * 0.02).g);
    emit = uOutside * (0.25 + 1.5 * smoothstep(0.35, 0.75, cloud)) * mix(1.0, 0.45, low) * (1.0 + run * 0.8) + uOutside * bead * 1.2 + uFlash * vec3(0.5, 0.62, 0.85) * (0.25 + cloud); alb = vec3(0.01); gloss = 0.95; h = run * 0.01; }
  if (h != 0.0) n = bump(n, vW, h);
  float back = clamp(-vW.z / 2.6, 0.0, 1.0);
  vec2 at = w + vec2(n.x, -n.y) * 0.22; vec4 info = infoAt(w);
  if (info.g < 14.0 && vKind != 7) { vec3 g; float k = growth(w, uv, info.g, g); alb = mix(alb, vec3(0.012, 0.03, 0.045), k); gloss = mix(gloss, 0.85, k); emit += g * 0.8; }
  vec3 col = lit(at, n, v, alb, clamp(gloss, 0.02, 1.0), metal, back) + emit;
  col *= mix(1.0, 0.82, back) * mix(0.55, 1.0, smoothstep(-0.12, 0.35, info.r + (1.0 - an.z) * 0.6));
  gl_FragColor = vec4(col, 1.0);
}`;

const WALL_VERT = /* glsl */ `
attribute vec3 aRoom; varying vec3 vP; varying vec3 vRoom;     // height above the floor, height below the ceiling, 0 wall 1 duct 2 grating
void main() { vP = position; vRoom = aRoom; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;

const WALL_FRAG = SURFACE_GLSL + /* glsl */ `
uniform sampler2D uLowA, uLowN, uHighA, uHighN;
uniform vec3 uLow, uHigh, uCap; uniform float uDado, uRust, uWet; uniform bool uRock;
varying vec3 vP, vRoom;
void main() {
  vec2 w = vec2(vP.x, -vP.y), uv = vec2(vP.x, vP.y) / 12.0; vec3 v = normalize(cameraPosition - vP), n = vec3(0.0, 0.0, 1.0), alb, emit = vec3(0.0); float gloss, metal = 0.0;
  vec4 info = infoAt(w), big = texture2D(uGrunge, vP.xy * 0.045), mid = texture2D(uGrunge, vP.xy * vec2(0.21, 0.17) + 0.37), fine = texture2D(uGrunge, vP.xy * 0.9);
  float floorH = vRoom.x, ceilH = vRoom.y;
  if (vRoom.z > 0.5 && vRoom.z < 1.5) {                       // inside a duct: thin folded sheet metal
    vec2 f = vec2(fract(vP.x + 0.5) - 0.5, fract(vP.y) - 0.5); float seam = smoothstep(0.05, 0.02, abs(f.x)), lip = smoothstep(0.09, 0.05, abs(f.x)) - seam, fold = (abs(f.y) - abs(f.x)) * 0.12 * step(abs(f.x), abs(f.y));
    vec2 q = vec2(abs(f.x) - 0.1, abs(f.y) - 0.4); float screw = smoothstep(0.03, 0.015, length(q));
    n = normalize(vec3(sign(f.x) * (abs(f.x) < 0.09 ? 0.45 : -0.08) * step(0.03, abs(f.x)), sign(f.y) * -0.06, 1.0));
    alb = vec3(0.2, 0.22, 0.22) * (0.55 + 0.6 * mid.r + 0.25 * lip + screw * 0.5) * (1.0 - seam * 0.6); alb = mix(alb, vec3(0.06, 0.045, 0.03), smoothstep(0.35, 0.9, big.r + 0.35 * mid.b)); alb *= 1.0 - 0.45 * mid.a; gloss = 0.45 * (0.6 + fine.g * 0.7); metal = 0.55;
  } else if (vRoom.z > 1.5) {                                 // grating with dark pipes behind
    vec2 par = (cameraPosition.xy - vP.xy) * 0.03, f = abs(fract(vP.xy * 4.0) - 0.5), g = abs(fract((vP.xy + par) * vec2(0.7, 1.0)) - 0.5);
    float bar = max(smoothstep(0.36, 0.42, f.x), smoothstep(0.36, 0.42, f.y)), frame = max(smoothstep(0.46, 0.475, abs(fract(vP.x * 0.5) - 0.5)), smoothstep(0.46, 0.475, abs(fract(vP.y * 0.5) - 0.5))), pipe = sqrt(max(0.0, 1.0 - pow(g.y * 3.6, 2.0)));
    n = bar > 0.5 ? normalize(vec3(sign(fract(vP.x * 4.0) - 0.5) * smoothstep(0.36, 0.42, f.x) * 0.4, sign(fract(vP.y * 4.0) - 0.5) * smoothstep(0.36, 0.42, f.y) * 0.4, 1.0)) : normalize(vec3(0.0, (fract(vP.y + par.y) - 0.5) * 3.0, 1.0));
    alb = mix(vec3(0.05, 0.04, 0.03) * pipe, vec3(0.2, 0.21, 0.19) * (0.6 + 0.6 * mid.r), max(bar, frame)); alb = mix(alb, vec3(0.13, 0.05, 0.02), smoothstep(0.4, 0.8, mid.b) * bar * uRust); gloss = 0.4 * bar; metal = 0.5 * bar;
  } else {
    bool low = floorH < uDado || uRock; vec4 A = low ? texture2D(uLowA, uv) : texture2D(uHighA, uv), N = low ? texture2D(uLowN, uv) : texture2D(uHighN, uv);
    n.xy = N.xy * 2.0 - 1.0; if (uRock) n.xy *= 1.3; n.z = sqrt(max(0.05, 1.0 - dot(n.xy, n.xy)));
    alb = (low ? uLow : uHigh) * A.r * 1.45; gloss = A.b;
    float dirt = smoothstep(0.35, 0.95, big.r * 0.75 + mid.r * 0.45 + 0.25 * smoothstep(1.2, 0.0, floorH) + 0.22 * smoothstep(1.4, 0.0, ceilH) - 0.12);
    float drip = mid.a * smoothstep(0.35, 0.7, big.b + 0.25), rust = smoothstep(0.42, 0.85, uRust * (A.g * 0.55 + mid.b * 0.42 + big.b * 0.28 + drip * 0.35 + 0.18 * smoothstep(0.5, 0.0, floorH)));
    alb *= mix(1.0, 0.42, dirt); alb = mix(alb, alb * vec3(0.55, 0.42, 0.33), drip * 0.7 * uRust);
    alb = mix(alb, mix(vec3(0.17, 0.06, 0.02), vec3(0.05, 0.02, 0.012), fine.r), rust * (uRock ? 0.0 : 0.85)); gloss *= 1.0 - 0.75 * rust;
    alb *= 1.0 - 0.72 * N.z;
    if (uDado > 0.0 && !uRock) {                              // rail between the two treatments
      float d = floorH - uDado, r = smoothstep(0.075, 0.06, abs(d)); if (r > 0.0) { n = normalize(mix(n, vec3(0.0, d * 14.0, 1.0), r)); alb = mix(alb, uCap * (0.6 + 0.6 * mid.r), r); gloss = mix(gloss, 0.55, r); }
      alb *= 1.0 - 0.45 * smoothstep(0.16, 0.0, uDado - floorH - 0.07) * step(d, -0.06);
    }
    if (!uRock) { float kick = smoothstep(0.24, 0.22, floorH); alb = mix(alb, alb * 0.25 + 0.006, kick); }
    // Condensation: beads that catch the lamps, more of them low and near the ceiling.
    float bead = smoothstep(0.83, 0.93, texture2D(uGrunge, vP.xy * 1.7).g) * smoothstep(0.4, 0.75, big.r + 0.2) * uWet; gloss = mix(gloss, 0.95, max(bead, drip * uWet * 0.6)); n = normalize(n + vec3(bead * (fine.r - 0.5), bead * 0.5, 0.0));
  }
  float ao = mix(0.3, 1.0, smoothstep(-0.05, 1.1, info.r)) * mix(0.72, 1.0, smoothstep(0.0, 2.2, ceilH)); if (vRoom.z > 0.5 && vRoom.z < 1.5) ao = mix(0.55, 1.0, smoothstep(0.0, 0.4, info.r));
  if (info.g < 14.0) { vec3 g; float k = growth(w, vP.xy, info.g, g); alb = mix(alb, vec3(0.014, 0.035, 0.05), k); gloss = mix(gloss, 0.85, k); metal *= 1.0 - k; emit = g; }
  vec3 col = lit(w, n, v, alb, clamp(gloss, 0.02, 1.0), metal, vRoom.z > 0.5 ? 0.35 : 1.0) * ao + emit;
  gl_FragColor = vec4(col, 1.0);
}`;

// The sawn face of the steel, nearest to the viewer: a plate edge that catches light, some structure behind it, then black.
const CUT_FRAG = SURFACE_GLSL + /* glsl */ `
uniform bool uRock; uniform float uRockFrom; uniform vec3 uCut; uniform float uCheap;
varying vec3 vP;
void main() {
  vec2 w = vec2(vP.x, -vP.y); vec4 info = infoAt(w); float d = max(0.0, -info.r);
  vec2 e = vec2(0.12, 0.0), g = vec2(infoAt(w + e).r - infoAt(w - e).r, infoAt(w + e.yx).r - infoAt(w - e.yx).r); g /= max(length(g), 1e-3);
  vec3 v = normalize(cameraPosition - vP), n = vec3(0.0, 0.0, 1.0); vec4 a = texture2D(uGrunge, vP.xy * 0.13), b = texture2D(uGrunge, vP.xy * 0.6), big = texture2D(uGrunge, vP.xy * vec2(0.021, 0.034));
  vec3 near = lightAt(w + g * (d + 0.3)) , col;
  if (uRock || w.y > uRockFrom) {
    float k = texture2D(uGrunge, vP.xy * 0.07).r + 0.3 * b.r; n = bump(n, vP, a.r * 0.5 + b.r * 0.1); vec3 l = normalize(vec3(g.x, -g.y, 0.35));
    col = vec3(0.05, 0.058, 0.066) * (0.3 + k) * near * exp(-d * 2.0) * (0.25 + max(dot(n, l), 0.0) * 1.6) + vec3(0.0065, 0.0095, 0.0125) * (0.25 + k * k * 1.3) * (0.35 + 0.65 * exp(-d * 0.28)) * (0.6 + 0.8 * max(dot(n, vec3(-0.45, 0.75, 0.48)), 0.0));
  } else {
    // Plate, stiffeners and flange around every room; past them the bays between two decks: frames, stringers, pipes, braces.
    float wob = (b.g - 0.5) * 0.012, plate = smoothstep(0.125, 0.115, d + wob), lip = smoothstep(0.035, 0.0, d + wob), inner = smoothstep(0.155, 0.145, d) - plate;
    float along = abs(g.x) > abs(g.y) ? w.y : w.x, rib = smoothstep(0.045, 0.03, abs(fract(along) - 0.5)) * step(0.13, d) * smoothstep(0.62, 0.6, d), flange = smoothstep(0.03, 0.02, abs(d - 0.6));
    vec3 steel = uCut * (0.6 + 0.8 * a.r) * (0.8 + 0.4 * b.g), glow = near * exp(-d * 2.2), far = (near * 0.10 * exp(-d * 0.55) + uAmbient) * uCut;
    col = steel * plate * (glow * 0.60 + uAmbient * 1.3) + steel * lip * near * 1.4 + steel * inner * glow * 0.05;
    col += uCut * (rib * 0.35 + flange * 0.3 + (1.0 - plate) * 0.05) * glow * (1.0 - plate);
    if (uCheap < 0.5) {
      vec2 bay = vec2(4.0, 3.0), id = floor(w / bay), f = w - (id + 0.5) * bay, h = abs(f); float r = fract(sin(dot(id, vec2(12.7, 311.7))) * 4358.5), r2 = fract(r * 57.31), s = 0.16 + 0.10 * a.r + 0.10 * smoothstep(1.4, -1.5, f.y);
      // A round thing across the bay: k = distance from its middle over its radius. Lit from above.
      #define ROUND(k, bright) { float q_ = (k); if (abs(q_) < 1.0) s = (bright) * (0.22 + 0.78 * pow(max(0.0, 1.0 - (q_ + 0.45) * (q_ + 0.45) * 0.75), 2.0)); else s *= mix(0.45, 1.0, smoothstep(1.0, 2.2, abs(q_))); }
      if (r < 0.34) { float y = f.y - (r2 - 0.5) * 1.4; ROUND(y / 0.17, 0.62) float joint = abs(fract(w.x * 0.5) - 0.5) * 2.0; if (joint < 0.07) ROUND(y / 0.24, 0.8) ROUND((y - 0.42) / 0.09, 0.5) }
      else if (r < 0.52) { float x = f.x - (r2 - 0.5) * 2.0; ROUND(x / 0.2, 0.55) ROUND((x - 0.45) / 0.07, 0.5) if (abs(fract(w.y) - 0.5) < 0.05) ROUND(x / 0.27, 0.75) }
      else if (r < 0.70) { float e = abs(f.x * 0.6 + (r2 > 0.5 ? 1.0 : -1.0) * f.y * 0.8); if (e < 0.13) s = 0.42 + 0.25 * step(0.10, e); else s *= mix(0.6, 1.0, smoothstep(0.13, 0.4, e)); }
      else if (r < 0.80) { vec2 q = h - vec2(1.15, 0.72); float e = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); if (e < 0.0) s = 0.30 + 0.22 * smoothstep(0.9, -0.9, f.y) + 0.25 * smoothstep(-0.06, 0.0, e); else s *= mix(0.5, 1.0, smoothstep(0.0, 0.35, e)); }
      vec2 web = bay * 0.5 - h; float edge = min(web.x, web.y), hole = length(vec2(fract((web.x < web.y ? w.y : w.x) * 0.5) * 2.0 - 1.0, edge) / vec2(0.26, 0.17));
      float strong = web.x < web.y ? mod(floor(w.x / bay.x + 0.5), 2.0) : mod(floor(w.y / bay.y + 0.5), 2.0); // every second one is only a light stiffener
      if (strong < 0.5 && edge > 0.10) s *= mix(0.7, 1.0, smoothstep(0.10, 0.5, edge)); else if (edge < 0.34) { s = edge < 0.04 ? 0.46 : 0.24 + 0.1 * b.g; if (hole < 1.0) s = 0.06 + 0.1 * hole; else if (hole < 1.18) s += 0.14; } else s *= mix(0.55, 1.0, smoothstep(0.34, 0.75, edge));
      s = mix(s, s * 0.55, smoothstep(0.4, 0.75, big.r + 0.25 * a.b)); // damp and old rust
      s = mix(0.19, s, 0.62); // it is there when you look for it, and never louder than a room
      col += far * s * smoothstep(0.62, 0.75, d) * mix(1.0, 0.45, smoothstep(1.5, 7.0, d)) * 0.76;
    } else { vec2 h = abs(fract(w * vec2(0.25, 0.3333)) - 0.5) * vec2(4.0, 3.0); col += far * (0.13 + 0.16 * a.r) * (0.75 + 0.5 * smoothstep(0.3, 0.26, 0.5 * min(4.0 - 2.0 * h.x, 3.0 - 2.0 * h.y))) * smoothstep(0.62, 0.75, d); }
    col += vec3(0.014, 0.021, 0.028) * lip * (0.6 + 0.6 * a.r);  // a faint cool line, so ledges read even in the dark
  }
  if (info.g < 14.0) { vec3 q; float k = growth(w, vP.xy, info.g + d * 1.6, q); col = mix(col, col * 0.4, k) + q * exp(-d * 2.4) * 0.9; }
  gl_FragColor = vec4(col, 1.0);
}`;

// All solid surfaces of the ship share these few programs and one set of uniforms.
export function makeMaterials(shared, baker) {
  // uBody: where the colony is and how brightly it burns. Its own kind answers.
  const own = {
    uGrunge: { value: baker.grunge }, uPrint: { value: null }, uInfo: { value: null }, uLevelSize: { value: new THREE.Vector2(1, 1) }, uNests: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    uLowA: { value: null }, uLowN: { value: null }, uHighA: { value: null }, uHighN: { value: null }, uLow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() }, uCap: { value: new THREE.Vector3() },
    uDado: { value: 0 }, uRust: { value: 0.5 }, uWet: { value: 0.5 }, uRock: { value: false }, uRockFrom: { value: 1e4 }, uCut: { value: new THREE.Vector3(0.1, 0.11, 0.115) }, uBody: { value: new THREE.Vector4() }, uLamps: { value: null }, uFlash: { value: 0 }, uOutside: { value: new THREE.Vector3() },
  };
  const uniforms = { ...shared.uniforms, ...own }, white = { value: new THREE.Vector3(1, 1, 1) };
  const make = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, uGlow: white }, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });
  const cutVert = 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  return {
    uniforms, own,
    uber: make(UBER_VERT, UBER_FRAG), lamp: make(UBER_VERT, UBER_FRAG, { defines: { LAMP: 1 } }), wall: make(WALL_VERT, WALL_FRAG), cut: make(cutVert, CUT_FRAG),
    // The same program with a glow colour of its own, for things that change state.
    glowing(color = [1, 1, 1]) { const m = make(UBER_VERT, UBER_FRAG); m.uniforms.uGlow = { value: new THREE.Vector3(...color) }; return m; },
    setTheme(t, wet) {
      const size = shared.quality > 1 ? 1024 : 512; baker.keep([t.low.wall, t.high.wall], size); const lo = baker.panel(t.low.wall, size), hi = baker.panel(t.high.wall, size);
      own.uLowA.value = lo.a; own.uLowN.value = lo.n; own.uHighA.value = hi.a; own.uHighN.value = hi.n; own.uLow.value.set(...t.low.color); own.uHigh.value.set(...t.high.color); own.uCap.value.set(...t.cap);
      own.uDado.value = t.dado; own.uRust.value = t.rust; own.uWet.value = wet; own.uRock.value = !!t.rock; own.uCut.value.set(...t.side.map((v, i) => [0.075, 0.085, 0.092][i] + v * 0.28)); own.uFlash.value = 0; own.uOutside.value.set(...(t.outside === 'deep' ? [0.012, 0.07, 0.085] : [0.035, 0.055, 0.08]));
    },
  };
}
