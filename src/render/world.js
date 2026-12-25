import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL } from './glsl.js';

// Placeholder boxes: enough to light and to stand on.
export class World {
  constructor(shared) { this.shared = shared; this.opaque = new THREE.Group(); this.over = new THREE.Group(); }
  setLevel(sim) {
    this.opaque.clear();
    const pos = [], col = [], g = sim.grid;
    const quad = (x, y, w, h, z, c) => { pos.push(x, -y, z, x, -y - h, z, x + w, -y - h, z, x, -y, z, x + w, -y - h, z, x + w, -y, z); for (let i = 0; i < 6; i++) col.push(...c); };
    for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
      if (g.solid(c, r)) quad(c, r, 1, 1, 0.9, [0.02, 0.025, 0.03]);
      else quad(c, r, 1, 1, g.backAt(c, r) === 3 ? -0.9 : -2.6, (c + r) & 1 ? [0.3, 0.33, 0.33] : [0.27, 0.3, 0.3]);
      if (g.stands(c, r) && !g.solid(c, r)) quad(c, r, 1, 0.12, 0.6, [0.4, 0.35, 0.2]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.opaque.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...this.shared.uniforms }, vertexShader: 'attribute vec3 color; varying vec3 vC, vP; void main() { vC = color; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: LIGHT_GLSL + 'varying vec3 vC, vP; void main() { gl_FragColor = vec4(shade(vec2(vP.x, -vP.y), vec3(0, 0, 1), vC, 0.3, 0.0), 1.0); }' })));
  }
  frame() {}
  dispose() {}
}
