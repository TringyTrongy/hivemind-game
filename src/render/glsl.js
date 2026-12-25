// Lighting shared by every material. The light field textures cover uLightRect (x0, y0, w, h in world units, y down).
// Directions and normals are in GL space: x right, y UP, z toward the viewer.
export const LIGHT_GLSL = /* glsl */ `
uniform sampler2D uLightColor, uLightDir;
uniform vec4 uLightRect;
uniform vec3 uAmbient;
vec2 lightUv(vec2 world) { return vec2((world.x - uLightRect.x) / uLightRect.z, 1.0 - (world.y - uLightRect.y) / uLightRect.w); }
vec3 lightAt(vec2 world) { return texture2D(uLightColor, lightUv(world)).rgb + uAmbient; }
// v = direction from the surface to the eye. (0, 0, 1) is close enough for anything near the play plane.
vec3 shadeView(vec2 world, vec3 n, vec3 v, vec3 albedo, float gloss, float metal) {
  vec2 uv = lightUv(world);
  vec3 c = texture2D(uLightColor, uv).rgb, d = texture2D(uLightDir, uv).rgb;
  float lum = max(dot(c, vec3(0.299, 0.587, 0.114)), 1e-4), focus = clamp(length(d) / lum, 0.0, 1.0);
  vec3 l = normalize(d + vec3(0.0, 0.0, 1e-3));
  float wrap = mix(0.5, max(dot(n, l) * 0.85 + 0.15, 0.0), focus);
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), mix(6.0, 90.0, gloss)) * gloss * focus * 1.6;
  vec3 amb = uAmbient * (0.75 + 0.35 * n.y);
  return albedo * (1.0 - metal * 0.6) * (c * wrap + amb) + mix(vec3(1.0), albedo, metal) * c * spec;
}
vec3 shade(vec2 world, vec3 n, vec3 albedo, float gloss, float metal) { return shadeView(world, n, vec3(0.0, 0.0, 1.0), albedo, gloss, metal); }
`;

// For materials in an "over" group: the picture so far and its depth. Needs LIGHT_GLSL or its own uniforms, not both twice.
export const SCENE_GLSL = /* glsl */ `
uniform sampler2D uScene, uDepth;
uniform vec2 uResolution, uNearFar;
vec2 sceneUv() { return gl_FragCoord.xy / uResolution; }
vec3 sceneAt(vec2 uv) { return texture2D(uScene, clamp(uv, 0.001, 0.999)).rgb; }
// Distance from the eye along the view axis, in world units, of whatever is behind this pixel.
float sceneDepth(vec2 uv) { float z = texture2D(uDepth, uv).r * 2.0 - 1.0; return 2.0 * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x)); }
`;

export const NOISE_GLSL = /* glsl */ `
float hash1(float n) { return fract(sin(n) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;
