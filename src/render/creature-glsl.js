// The skin of the colony. Lobes are soft spheres joined in log space, which gives a smooth outline, a height and a normal in closed form.
import { LIGHT_GLSL } from './glsl.js';

export const MAX_LOBES = 72, MAX_LIGHTS = 14;

export const BODY_VERT = /* glsl */ `
varying vec2 vWorld; varying vec4 vClip;
uniform vec4 uBox;
void main() {
  vWorld = mix(uBox.xy, uBox.zw, position.xy * 0.5 + 0.5);
  vec4 clip = projectionMatrix * viewMatrix * vec4(vWorld.x, -vWorld.y, 0.0, 1.0), deep = projectionMatrix * viewMatrix * vec4(vWorld.x, -vWorld.y, 0.55, 1.0);
  vClip = clip; gl_Position = vec4(clip.xy, deep.z / deep.w * clip.w, clip.w);
}`;

export const BODY_FRAG = /* glsl */ `
precision highp float;
${LIGHT_GLSL}
uniform sampler2D uScene;
uniform float uCheap;
uniform float uTime;
uniform vec4 uLobe[${MAX_LOBES}];   // x, y, radius, seed
uniform vec4 uCord[${MAX_LOBES}];   // the lobe it hangs from (x, y), strength, seed
uniform int uLobes, uLights;
uniform vec4 uLight[${MAX_LIGHTS}];  // x, y, strength, seed
uniform vec3 uLightHue[${MAX_LIGHTS}];
uniform vec4 uState;                 // hurt, dim, surge, dying
uniform vec4 uHeart;                 // heart x, y, aim x, y
uniform vec4 uGulp;                  // someone going down: x, y, how far, -
uniform float uDetail;               // 0 when it is small on the screen: fewer lines, bolder lights
uniform vec2 uToUv;                  // world units to screen uv
varying vec2 vWorld; varying vec4 vClip;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.13 + 7.7) * 0.3 + noise(p * 4.31 + 3.1) * 0.15; }

void main() {
  float hurt = uState.x, dim = uState.y, surge = uState.z, dying = uState.w, lit = 1.0 - dim * 0.96;
  vec2 q = vWorld - uHeart.xy;
  // The outline is never still.
  float wa = 0.5 + 0.5 * sin(q.y * 3.1 + uTime * 0.8 + 1.4 * sin(q.x * 2.3 - uTime * 0.3)), wb = 0.5 + 0.5 * sin(q.x * 2.7 - uTime * 0.7 + 1.4 * sin(q.y * 2.6 + uTime * 0.4)), wc = 0.5 + 0.5 * sin(q.x * 9.1 + 2.0 * sin(q.y * 7.3 + uTime * 0.9) - uTime);
  vec2 p = vWorld + (vec2(wa, wb) - 0.5) * 0.10 + (vec2(wc, wa) - 0.5) * 0.030;
  float f = 1e-9, fr = 0.0, fc = 1e-9, best = 0.0, second = 0.0, bestSeed = 0.0, rims = 0.0, cords = 0.0;
  vec2 g = vec2(0.0), gc = vec2(0.0), local = vec2(0.0), bestAt = vec2(0.0);
  for (int i = 0; i < uLobes; i++) {
    vec4 b = uLobe[i]; vec2 d = p - b.xy; float ir = 1.0 / b.z, e = dot(d, d) * ir * ir; vec4 cd = uCord[i];
    if (e > 6.0 && cd.z <= 0.0) continue; // too far to matter
    float w = exp(-3.0 * e); f += w; g += w * d * ir; fr += w * b.z; local += w * (d * 1.2 + b.w * vec2(1.9, -1.3));
    float c = exp(-8.0 * e) * b.z; fc += c; gc += c * d * ir;
    if (c > best) { second = best; best = c; bestAt = d * ir; bestSeed = b.w; } else second = max(second, c);
    // Bells within bells: the far wall of every lobe shows as a thin bright line.
    float edge = (sqrt(e) - 0.86 + (wa - 0.5) * 0.16) * 9.0; rims += exp(-edge * edge) * (0.35 + 0.65 * fract(b.w * 7.31));
    if (cd.z > 0.0) { vec2 ba = cd.xy - b.xy, pa = p + (vec2(wb, wa) - 0.5) * 0.14 - b.xy; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0), l = length(pa - ba * h); cords += cd.z * exp(-l * l * 1500.0) * (0.45 + 0.9 * smoothstep(0.8, 1.0, fract(h * 1.3 - uTime * 0.5 + cd.w))); }
  }
  float phi = 1.0 + log(f) / 3.0;
  if (phi < -1.2) discard;
  float radius = fr / f, inside = clamp(phi, 0.0, 1.0), root = sqrt(max(phi, 0.002)), high = radius * root * 1.6;
  // Under the clear mantle hangs a darker, tighter mass of the same lobes.
  float meat = 1.0 + log(fc * 3.2) / 8.0, grain0 = noise(vWorld * 2.6 - uHeart.xy * 2.6 + 5.0), edge0 = mix(0.22, 0.52, grain0), core = smoothstep(edge0, edge0 + 0.34, meat), rind = smoothstep(0.08, 0.0, abs(meat - edge0 - 0.10));
  local /= f;
  vec3 light = lightAt(vWorld); light /= 1.0 + 1.5 * dot(light, vec3(0.3, 0.5, 0.2)); // it drinks light: even under a lamp it stays dark
  vec3 dirv = texture2D(uLightDir, lightUv(vWorld)).rgb;
  float grain = fbm(local * 3.2 + vec2(uTime * 0.05, 0.0)), fibre = abs(noise(local * 5.0 + 11.0 + uTime * 0.04) - 0.5) * 2.0;

  // Light from the taken: a bright organ in a capsule, and a haze that the flesh carries.
  vec3 haze = vec3(0.0), organ = vec3(0.0);
  for (int j = 0; j < uLights; j++) {
    vec4 l = uLight[j]; vec2 d = vWorld - l.xy + (vec2(wa, wb) - 0.5) * 0.07; float turn = l.w * 6.283 + sin(uTime * 0.3 + l.w * 50.0) * 0.6; d = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d * vec2(1.0, 0.72) * mix(0.66, 1.0, uDetail);
    float r2 = dot(d, d), r = sqrt(r2);
    vec3 hue = uLightHue[j] * l.z;
    haze += hue * (0.014 / (r2 + 0.022)) * exp(-r * 1.5);
    // Seen close, what glows in there is small, and curled up, and has a head.
    vec2 k = d - vec2(-0.012, -0.008); float bow = atan(k.y, k.x), back1 = exp(-pow((length(k) - 0.046) * 78.0, 2.0)) * smoothstep(-2.3, -1.2, bow) * smoothstep(1.5, 0.7, bow), headed = exp(-dot(d - vec2(0.004, 0.046), d - vec2(0.004, 0.046)) * 3400.0);
    float shell = exp(-pow((r - 0.112 - 0.012 * sin(bow * 2.0 + l.w * 30.0)) * 70.0, 2.0)) * (0.35 + 0.65 * smoothstep(-0.4, 0.9, sin(bow + l.w * 17.0)));
    organ += hue * (exp(-r2 * 230.0) * 0.50 + shell * 0.34) + mix(hue, vec3(l.z), 0.7) * (back1 * 0.75 + headed * 1.25 + exp(-r2 * 900.0) * 0.5);
  }
  haze *= lit; organ *= lit;

  if (phi <= 0.0) { // just outside: the glow it sheds into the air
    gl_FragColor = vec4(haze * exp(phi * 3.2) * 0.05, 0.0); return;
  }
  vec3 soft = normalize(vec3(g / f / root, 1.0)), hard = normalize(vec3(gc / fc, 0.55));
  float crease = smoothstep(0.0, 0.5, (best - second) / (best + second + 1e-6));
  float wrinkle = noise(local * 8.0 + uTime * 0.06), wrinkle2 = noise(local * 8.0 + 31.0);
  vec3 n = normalize(mix(soft, hard, 0.40 * inside) + vec3(vec2(wrinkle, wrinkle2) - 0.5, 0.0) * mix(0.16, 0.34, uDetail));
  n.y = -n.y; soft.y = -soft.y;
  float facing = clamp(soft.z, 0.0, 1.0), fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.4), limb = pow(1.0 - facing, 2.6) * (0.45 + 1.1 * wa);

  // What is behind it, bent and tinted. The mantle is nearly clear, the inner mass is ink.
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5, bend = -vec2(n.x, n.y) * high * 0.7 * uToUv; float gulp = 0.0; // the flesh clears around someone who is going down
  if (uGulp.z > 0.0) { vec2 gd = (vWorld - uGulp.xy) * vec2(1.35, 0.75); gulp = exp(-dot(gd, gd) * 2.0) * uGulp.w; core *= 1.0 - 0.9 * gulp; bend *= 1.0 - 0.85 * gulp; }
  vec3 back = vec3(0.0);   // without a copy of the picture it is blended over it instead of bending it
  if (uCheap < 0.5) {
  back = vec3(texture2D(uScene, uv + bend * 0.88).r, texture2D(uScene, uv + bend).g, texture2D(uScene, uv + bend * 1.14).b);
  back = mix(back, 0.25 * (texture2D(uScene, uv + bend + uToUv * vec2(0.07, 0.03)).rgb + texture2D(uScene, uv + bend + uToUv * vec2(-0.03, 0.07)).rgb + texture2D(uScene, uv + bend + uToUv * vec2(-0.07, -0.03)).rgb + texture2D(uScene, uv + bend + uToUv * vec2(0.03, -0.07)).rgb), 0.6 * inside * (1.0 - gulp));
  }
  float dense = mix(1.0, 0.16, dim) * (1.0 - 0.75 * dying); dense *= 1.0 - 0.8 * gulp;
  vec3 through = exp(-dense * (high * vec3(3.0, 2.3, 1.9) + core * vec3(2.9, 2.6, 2.3)));

  // Skin: slow bands and spots that wander, canals that run out from the middle of every lobe.
  float rad = length(bestAt), ang = atan(bestAt.y, bestAt.x);
  float bands = 0.5 + 0.5 * sin(rad * 10.0 - uTime * 0.5 + bestSeed * 20.0 + grain * 6.0);
  float spots = smoothstep(0.62, 0.74, noise(local * 7.0 + vec2(uTime * 0.09, -uTime * 0.07)));
  float canals = pow(abs(cos(ang * 4.0 + bestSeed * 11.0 + (wc - 0.5) * 1.6)), 30.0) * smoothstep(0.15, 0.45, rad) * smoothstep(0.95, 0.6, rad);
  float fibres = smoothstep(0.10, 0.0, fibre) * core;
  vec3 ink = mix(vec3(0.008, 0.026, 0.036), vec3(0.036, 0.020, 0.062), clamp(grain * 1.9 - 0.45 + 0.25 * bands, 0.0, 1.0));
  vec3 flesh = mix(vec3(0.020, 0.036, 0.042), ink * (0.7 + 0.6 * bands), core) + vec3(0.05, 0.10, 0.11) * spots * core;
  vec3 veil = vec3(0.56, 0.68, 0.72); // pearl, not blue: the blue is only in the light
  float fine = mix(0.35, 1.0, uDetail), lines = fine * (rims * 0.20 * (1.0 - 0.5 * core) + canals * 0.22 + rind * 0.34 + fibres * 0.22);

  vec3 lum = light * 1.4 + uAmbient * 2.0;
  float wrap = dot(dirv, dirv) > 1e-8 ? 0.5 + 0.5 * dot(n, normalize(dirv + vec3(0.0, 0.0, 1e-3))) : 0.7;
  vec3 c = back * through + (1.0 - through) * flesh * lum * wrap * 1.35 * mix(1.0, 0.3, dim);
  c += haze * (0.10 + 0.42 * grain * grain + 0.30 * spots * core) * mix(0.30, 1.0, core) * smoothstep(0.0, 0.35, inside) * mix(1.0, 0.45, fibres) * 0.62;
  c += (lum * 0.13 * veil + haze * 0.55) * (lines + cords * 0.6 * fine) * mix(1.0, 0.4, dim);
  float shade = mix(0.66, 1.0, mix(1.0, crease, core)) * (1.0 - 0.62 * smoothstep(0.35, 1.0, 1.0 - facing) * (1.0 - dim)), clear = dot(through, vec3(0.333)) * shade;
  c *= shade;     // thick glass is darkest near its edge
  c += organ + gulp * vec3(0.10, 0.22, 0.26) * (0.5 + 0.9 * lines) * (0.4 + uGulp.z);

  // Wet: a hard glint from the light field, a dim mirror of the room, and a thin film that shifts colour.
  vec3 l = normalize(dirv + vec3(0.0, 0.0, 1e-3)), h = normalize(l + vec3(0.0, 0.0, 1.0));
  float focus = clamp(length(dirv) / max(dot(light, vec3(0.299, 0.587, 0.114)), 1e-4), 0.0, 1.0), nh = max(dot(n, h), 0.0);
  c += light * focus * (pow(nh, 160.0) * 1.5 + pow(nh, 20.0) * 0.07) * mix(1.0, smoothstep(0.0, 0.3, limb), 0.6);
  if (uCheap < 0.5) c += texture2D(uScene, clamp(uv + vec2(n.x, n.y) * 0.9 * uToUv, 0.0, 1.0)).rgb * (0.010 + 0.20 * fres);
  vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.02, 0.30, 0.56) + n.z * 1.25 + high * 1.3 + wa * 0.7 + uTime * 0.015));
  c += film * (fres * 0.34 + 0.012) * (light * 0.40 + haze * 0.34 + 0.005);
  // Combs: rows of tiny beating plates along the edge of every bell, that split light like a comb jelly's.
  float row = smoothstep(0.16, 0.0, abs(rad - 0.80 - 0.05 * sin(ang * 3.0 + bestSeed * 9.0))) * smoothstep(0.02, 0.18, inside), plate = pow(0.5 + 0.5 * sin(ang * 46.0 + rad * 9.0), 3.0), wave = 0.5 + 0.5 * sin(ang * 3.0 - uTime * 2.6 + bestSeed * 30.0);
  vec3 split = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.62) + ang * 0.32 - uTime * 0.22 + bestSeed * 3.0));
  c += uDetail * split * row * plate * (0.25 + wave * wave) * (light * 0.75 + haze * 0.55 + 0.012) * lit * smoothstep(0.1, 0.6, fract(bestSeed * 5.7));
  c += (light * vec3(0.50, 0.78, 0.85) * 0.85 + haze * 0.45 + vec3(0.010, 0.026, 0.030)) * limb * (0.12 + 1.25 * pow(max(0.0, dot(soft, l)), 2.0));

  // Pain runs over it as pale static; a surge leaves its edge burning.
  float flick = 0.5 + 0.5 * sin(rad * 22.0 - uTime * 60.0 + bestSeed * 9.0);
  c += hurt * hurt * vec3(0.95, 0.75, 1.0) * (0.04 + 0.55 * limb + 0.7 * flick * lines + 0.08 * spots);
  c += surge * vec3(0.35, 0.8, 1.0) * (limb * 1.3 + lines * 0.5);
  float cover = smoothstep(0.0, max(fwidth(phi) * 1.5, 0.02), phi) * (1.0 - smoothstep(0.75, 1.0, dying));
  gl_FragColor = vec4(c * cover + haze * 0.05 * (1.0 - cover), cover * (1.0 - clear * uCheap));
}`;
