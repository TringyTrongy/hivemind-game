import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL, SCENE_GLSL } from './glsl.js';
import { INFO_GLSL } from './materials.js';

// A film of water on the floors: puddles that mirror the room, stretched upward so that lamps draw long streaks.
export class WetFloor {
  constructor(floors, mats) {
    const p = [], ix = []; for (const [a, b, y] of floors) { const n = p.length / 3; p.push(a, -y + 0.006, -2.58, b, -y + 0.006, -2.58, b, -y + 0.006, 0.89, a, -y + 0.006, 0.89); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.length ? p : [0, 0, 0], 3)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...mats.uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: LIGHT_GLSL + SCENE_GLSL + INFO_GLSL + /* glsl */ `
      uniform sampler2D uGrunge; uniform float uWet; uniform mat4 projectionMatrix; varying vec3 vP;
      void main() {
        vec2 w = vec2(vP.x, -vP.y); vec4 a = texture2D(uGrunge, vP.xz * vec2(0.09, 0.16)), b = texture2D(uGrunge, vP.xz * vec2(0.6, 0.9));
        float pool = smoothstep(0.62 - uWet * 0.42, 0.7 - uWet * 0.25, a.r + (b.r - 0.5) * 0.18); if (pool < 0.01) discard;
        vec3 ray = normalize(vP - cameraPosition); if (ray.y > -0.0005) discard;
        vec3 n = normalize(vec3((b.r - 0.5) * 0.10, 1.0, (a.b - 0.5) * 0.05)); vec3 r = reflect(ray, n);
        float t = (vP.z + 2.55) / max(-r.z, 0.02); vec3 hit = vP + r * t; hit.y = vP.y + (hit.y - vP.y) * 5.0 + 0.03; hit.x = vP.x + (hit.x - vP.x) * 0.5 + (b.r - 0.5) * 0.12;
        vec4 q = projectionMatrix * viewMatrix * vec4(hit, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5, s = vec2(0.0, 0.012);
        vec3 c = sceneAt(uv) * 0.4 + sceneAt(uv + s) * 0.3 + sceneAt(uv + s * 2.3) * 0.2 + sceneAt(uv + s * 4.0) * 0.1;
        vec3 l = texture2D(uLightColor, lightUv(w - vec2(0.0, 0.3))).rgb; float f = 0.35 + 0.65 * pow(1.0 - max(dot(-ray, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
        gl_FragColor = vec4((c * 1.15 + l * 0.05 * b.g) * f * pool, pool * (0.35 + 0.45 * f));
      }`,
    }));
    this.mesh.visible = this.any = floors.length > 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = -2;
  }
}

// Motes that hang in the air around the view and show up where there is light. In the trench it snows: everything that ever died up there, coming down.
export class Dust {
  constructor(sim, mats) {
    const snow = sim.level.theme === 'trench' ? 1 : 0, n = snow ? 1100 : 420, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const seeds = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) seeds[i] = (Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1; g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds.map(Math.abs), 4)); g.instanceCount = n;
    const ember = sim.level.theme === 'engine' ? 1 : 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...mats.uniforms, uEmber: { value: ember }, uSnow: { value: snow } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: LIGHT_GLSL + /* glsl */ `
      attribute vec4 aSeed; uniform float uTime, uEmber, uSnow; uniform vec4 uView; varying vec2 vQ; varying vec3 vC;
      void main() {
        vec2 area = uView.zw * 1.3; float z = mix(-2.3, 1.8, aSeed.z), t = uTime * (0.25 + aSeed.w);
        vec2 p = aSeed.xy * area + vec2(sin(t * 0.7 + aSeed.x * 40.0) * 0.5 + t * 0.12, t * 0.10 * (aSeed.w - 0.3) + cos(t * 0.5 + aSeed.y * 30.0) * 0.3); p.y -= uEmber * step(0.8, aSeed.w) * uTime * 0.9; p.y += uSnow * uTime * (0.22 + 0.35 * aSeed.w); p.x += uSnow * sin(uTime * 0.21 + p.y * 0.35) * 0.5;
        p = mod(p - uView.xy, area) - area * 0.5 + uView.xy; float glow = uEmber * step(0.8, aSeed.w);
        vC = lightAt(p) * (0.25 + 0.75 * aSeed.w) * (0.75 + 0.9 * uSnow) + uSnow * vec3(0.006, 0.011, 0.014) + glow * vec3(1.0, 0.28, 0.04) * (0.6 + 0.4 * sin(uTime * 9.0 + aSeed.x * 60.0)); vQ = position.xy;
        gl_Position = projectionMatrix * viewMatrix * vec4(vec3(p.x, -p.y, z) + position * mix(0.012, 0.03, aSeed.y * aSeed.y) * (1.0 + 0.7 * uSnow), 1.0);
      }`,
      fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main() { float d = length(vQ); gl_FragColor = vec4(vC * smoothstep(1.0, 0.2, d), 1.0); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
}
