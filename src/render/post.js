import * as THREE from '../../vendor/three.module.min.js';

const VERT = 'varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }';

// Placeholder grade: exposure and a filmic curve.
export class Post {
  constructor(gl, shared) {
    this.gl = gl; this.shared = shared; this.camera = new THREE.Camera(); this.scene = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0]), 3));
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, depthTest: false, depthWrite: false, uniforms: { uImage: { value: null } }, fragmentShader: `
      varying vec2 vUv; uniform sampler2D uImage;
      void main() { vec3 c = texture2D(uImage, vUv).rgb * 1.1; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); }` });
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene.add(m);
  }
  resize() {}
  setLevel() {}
  frame(sim, events, dt, view, image) { this.mat.uniforms.uImage.value = image; this.gl.setRenderTarget(null); this.gl.render(this.scene, this.camera); }
}
