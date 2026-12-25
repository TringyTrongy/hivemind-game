import * as THREE from '../../vendor/three.module.min.js';

const MAX = 160, SPEED = 24, LIVE = 4.4;

// What the hum shows through walls for a few seconds: people, nests, the way home. Also the high-contrast outlines.
export class Reveal {
  constructor(shared) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('aAt', this.at); g.setAttribute('aLook', this.look); g.instanceCount = 0; this.g = g; this.shared = shared;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uniforms.uTime }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 aAt, aLook; varying vec2 vQ; varying vec4 vL; varying vec2 vS; void main() { vQ = position.xy * (aAt.zw + 0.35); vS = aAt.zw; vL = aLook; gl_Position = projectionMatrix * viewMatrix * vec4(aAt.x + vQ.x, aAt.y + vQ.y, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
      uniform float uTime; varying vec2 vQ, vS; varying vec4 vL;     // vL = kind, strength, warm, seed
      float rbox(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
      void main() {
        vec3 cold = mix(vec3(0.25, 0.8, 1.0), vec3(1.0, 0.45, 0.2), vL.z); float k = 0.0;
        if (vL.x < 0.5) { float head = length(vQ - vec2(0.0, vS.y - 0.17)) - 0.16, body = rbox(vQ + vec2(0.0, 0.17), vec2(vS.x * 0.72, vS.y - 0.19), 0.17), d = min(head, body); k = smoothstep(0.05, 0.0, abs(d)) * 0.9 + smoothstep(0.02, -0.2, d) * 0.16 + smoothstep(0.35, 0.0, max(d, 0.0)) * 0.12; }
        else if (vL.x < 1.5) { float r = length(vQ), t = fract(uTime * 0.5 + vL.w); k = smoothstep(0.06, 0.0, abs(r - vS.x * t)) * (1.0 - t) + smoothstep(0.3, 0.0, r) * 0.8; }
        else if (vL.x < 2.5) { float r = length(vQ); k = smoothstep(0.12, 0.02, r) + smoothstep(0.35, 0.0, r) * 0.25; }
        else k = smoothstep(0.045, 0.0, abs(rbox(vQ, vS, 0.08))) * 0.8;
        gl_FragColor = vec4(cold * k * vL.y, 1.0);
      }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 50;
  }
  frame(sim, view) {
    const cr = sim.creature, { at, look } = this, strong = this.shared.opts.contrast; let n = 0;
    const put = (x, y, w, h, kind, k, warm = 0, seed = 0) => { if (n < MAX && k > 0.01) { at.array.set([x, -y, w, h], n * 4); look.array.set([kind, k, warm, seed], n * 4); n++; } };
    const seen = (x, y) => { const s = cr.hum - Math.hypot(x - cr.x, y - cr.y) / SPEED; return s < 0 || cr.hum > LIVE ? 0 : Math.min(1, s * 6) * Math.min(1, (LIVE - cr.hum) * 1.2); };
    if (cr.hum <= LIVE || strong) {
      const near = (o) => Math.abs(o.x - view.x) < view.w / view.scale / 2 + 1;
      for (const h of sim.humans) if (h.alive && !h.gone) put(h.x, h.y - h.h / 2, h.w / 2, h.h / 2, 0, Math.max(seen(h.x, h.y - 1), strong && near(h) ? 0.7 : 0), h.weapon ? 1 : 0);
      for (const s of sim.nests) put(s.x, s.y, 1.1, 1.1, 1, seen(s.x, s.y), 0, 0.3);
      for (const z of sim.zones) if (z.type === 'exit') put(z.x, z.y, 1.6, 1.6, 1, seen(z.x, z.y), 0, 0.6);
      if (strong) for (const d of sim.devices) if (near(d)) put(d.x, d.y, 0.5, 0.55, 3, 0.6, 1);
      (sim.trail || []).forEach((p, i) => { const x = p.x ?? p[0], y = p.y ?? p[1]; put(x, y, 0.35, 0.35, 2, seen(x, y) * (0.45 + 0.55 * Math.max(0, Math.sin(sim.t * 6 - i * 0.7)))); });
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) at.needsUpdate = look.needsUpdate = true;
  }
}
