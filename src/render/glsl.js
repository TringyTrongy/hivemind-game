// Lighting shared by every material. The light field textures cover uLightRect (x0, y0, w, h in world units, y down).
export const LIGHT_GLSL = /* glsl */ `
uniform sampler2D uLightColor, uLightDir;
uniform vec4 uLightRect;
uniform vec3 uAmbient;
vec2 lightUv(vec2 world) { return vec2((world.x - uLightRect.x) / uLightRect.z, 1.0 - (world.y - uLightRect.y) / uLightRect.w); }
vec3 lightAt(vec2 world) { return texture2D(uLightColor, lightUv(world)).rgb + uAmbient; }
vec3 shade(vec2 world, vec3 n, vec3 albedo, float gloss, float metal) {
  vec2 uv = lightUv(world);
  vec3 c = texture2D(uLightColor, uv).rgb, d = texture2D(uLightDir, uv).rgb;
  float lum = max(dot(c, vec3(0.299, 0.587, 0.114)), 1e-4), focus = clamp(length(d) / lum, 0.0, 1.0);
  vec3 l = normalize(d + vec3(0.0, 0.0, 1e-3));
  float wrap = mix(0.5, max(dot(n, l) * 0.85 + 0.15, 0.0), focus);
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, h), 0.0), mix(6.0, 90.0, gloss)) * gloss * focus * 1.6;
  return albedo * (1.0 - metal * 0.6) * (c * wrap + uAmbient) + mix(vec3(1.0), albedo, metal) * c * spec;
}
`;
