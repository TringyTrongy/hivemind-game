// A plain stand-in for the real renderer: a shadowless light field, boxes for tiles, a tone map. Only for looking at actors.
import * as THREE from '../vendor/three.module.min.js';
import { LIGHT_GLSL } from '../src/render/glsl.js';
import { Actors } from '../src/render/actors.js';

const N = 64, FOV = 28;
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas; this.gl = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.gl.autoClear = false;
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.lc = new THREE.WebGLRenderTarget(320, 180, { ...half, count: 2 });
    this.lights = Array.from({ length: N }, () => new THREE.Vector4()); this.cols = Array.from({ length: N }, () => new THREE.Vector4()); this.cones = Array.from({ length: N }, () => new THREE.Vector4());
    this.shared = { quality: 3, list: [], addLight: (l) => this.shared.list.push(l), uniforms: {
      uLightColor: { value: this.lc.textures[0] }, uLightDir: { value: this.lc.textures[1] }, uLightRect: { value: new THREE.Vector4() }, uAmbient: { value: new THREE.Vector3(0.012, 0.016, 0.022) }, uTime: { value: 0 },
      uScene: { value: null }, uDepth: { value: null }, uResolution: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector4() } } };
    this.lightPass = this.full(`precision highp float; varying vec2 vUv; uniform vec4 uLightRect; uniform vec4 uP[${N}], uC[${N}], uK[${N}]; uniform int uN; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
      void main(){ vec2 w = vec2(uLightRect.x + vUv.x*uLightRect.z, uLightRect.y + (1.0-vUv.y)*uLightRect.w); vec3 c = vec3(0.0), d = vec3(0.0);
      for (int i=0;i<uN;i++){ vec2 q = uP[i].xy - w; float r = length(q), f = max(1.0 - r/uP[i].z, 0.0); f *= f; f /= 1.0 + r*r*0.12; if (uK[i].y < 3.0) { vec2 dir = vec2(cos(uK[i].x), sin(uK[i].x)); float an = acos(clamp(dot(-q/max(r,1e-3), dir), -1.0, 1.0)); f *= smoothstep(uK[i].y, uK[i].y*0.7, an); }
      vec3 k = uC[i].rgb*f*uP[i].w; c += k; d += normalize(vec3(q.x, -q.y, 1.0)) * dot(k, vec3(0.299,0.587,0.114)); } a = vec4(c,1.0); b = vec4(d,1.0); }`,
      { uLightRect: this.shared.uniforms.uLightRect, uP: { value: this.lights }, uC: { value: this.cols }, uK: { value: this.cones }, uN: { value: 0 } });
    this.post = this.full('varying vec2 vUv; uniform sampler2D uT; uniform vec2 uR; vec3 g(vec2 o){ return max(textureLod(uT, vUv+o/uR, 3.0).rgb-0.7, 0.0); } void main(){ vec3 c = texture2D(uT, vUv).rgb; vec3 b = vec3(0.0); for(int i=0;i<16;i++){ float a=float(i)*2.4, r=sqrt(float(i)+0.5)*7.0; b += g(vec2(cos(a),sin(a))*r); } c += b/16.0*0.6; c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14); gl_FragColor = vec4(pow(clamp(c,0.0,1.0), vec3(1.0/2.2)),1.0); }', { uT: { value: null }, uR: { value: new THREE.Vector2() } });
    this.copy = this.full('varying vec2 vUv; uniform sampler2D uT; void main(){ gl_FragColor = texture2D(uT, vUv); }', { uT: { value: null } });
    this.world = new THREE.Group(); this.scene = new THREE.Scene(); this.over = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
    this.actors = new Actors(this.shared); this.scene.add(this.world, this.actors.opaque); this.over.add(this.actors.over); this.resize();
  }
  full(fragmentShader, uniforms) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, glslVersion: /layout/.test(fragmentShader) ? THREE.GLSL3 : null })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.m = m; return s; }
  resize() {
    const w = innerWidth, h = innerHeight; this.gl.setSize(w, h, false); this.rt?.dispose(); this.back?.dispose();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.back = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.shared.uniforms.uScene.value = this.back.texture; this.shared.uniforms.uResolution.value.set(w, h);
  }
  setQuality(q) { this.shared.quality = q; }
  setLevel(sim) {
    this.world.clear(); const g = sim.grid, solid = [], back = [];
    for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) { const t = g.at(c, r); if (t === 1) solid.push([c, r, 0]); else back.push([c, r, g.backAt(c, r)]); if (t === 2 || t === 4) solid.push([c, r, 1]); }
    const mat = (cut) => new THREE.ShaderMaterial({ uniforms: this.shared.uniforms, defines: { CUT: cut }, vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vec4 p = instanceMatrix * vec4(position,1.0); vP = p.xyz; vN = normal; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: LIGHT_GLSL + 'varying vec3 vP; varying vec3 vN; void main(){ vec2 f = abs(fract(vP.xy)-0.5); float line = smoothstep(0.47,0.49,max(f.x,f.y)); vec3 a = CUT==1 ? vec3(0.03,0.035,0.04) : mix(vec3(0.22,0.27,0.28), vec3(0.08), line); if (CUT==1 && vN.z < 0.5) a = vec3(0.16,0.17,0.17); gl_FragColor = vec4(shade(vec2(vP.x,-vP.y)+vN.xy*vec2(0.1,-0.1), normalize(vN+vec3(0.0,0.0,0.2)), a, 0.3, 0.0),1.0); }' });
    const make = (list, geo, m, z) => { const im = new THREE.InstancedMesh(geo, m, list.length), q = new THREE.Matrix4(); list.forEach(([c, r, k], i) => { q.makeTranslation(c + 0.5, -r - (z === 0 && k ? 0.08 : 0.5), z === 0 ? -0.6 : k === 3 ? -0.9 : z); if (z === 0 && k) q.scale(new THREE.Vector3(1, 0.15, 0.8)); im.setMatrixAt(i, q); }); im.frustumCulled = false; this.world.add(im); };
    make(solid, new THREE.BoxGeometry(1, 1, 3), mat(1), 0); make(back, new THREE.PlaneGeometry(1, 1), mat(0), -2.6);
    this.actors.setLevel(sim);
  }
  frame(sim, events, dt, view) {
    const { gl, cam, shared } = this, u = shared.uniforms, hw = view.w / view.scale / 2, hh = view.h / view.scale / 2;
    u.uTime.value = sim.t; shared.list.length = 0; u.uLightRect.value.set(view.x - hw - 2, view.y - hh - 2, hw * 2 + 4, hh * 2 + 4);
    cam.aspect = view.w / view.h; cam.position.set(view.x, -view.y, hh / Math.tan((FOV / 2) * Math.PI / 180)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const l of sim.lamps) if (l.level > 0.02) shared.addLight({ x: l.x, y: l.y, color: l.taken > 0.5 ? [0.25, 0.85, 1] : l.color, r: l.r * 1.4, cone: l.cone, aim: l.aim, intensity: l.level * 1.3 });
    this.actors.frame(sim, events, dt, view);
    const L = shared.list.slice(0, N); L.forEach((l, i) => { this.lights[i].set(l.x, l.y, l.r, l.intensity ?? 1); this.cols[i].set(...l.color, 0); this.cones[i].set(l.aim || 0, l.cone ?? 4, 0, 0); });
    this.lightPass.m.material.uniforms.uN.value = L.length;
    gl.info.autoReset = false; gl.info.reset();
    gl.setRenderTarget(this.lc); gl.render(this.lightPass, cam);
    gl.setRenderTarget(this.rt); gl.setClearColor(0x000000); gl.clear(); gl.render(this.scene, cam);
    this.copy.m.material.uniforms.uT.value = this.rt.texture; gl.setRenderTarget(this.back); gl.render(this.copy, cam);
    gl.setRenderTarget(this.rt); gl.render(this.over, cam);
    gl.setRenderTarget(null); this.post.m.material.uniforms.uT.value = this.rt.texture; this.post.m.material.uniforms.uR.value.set(view.w, view.h); gl.render(this.post, cam);
    this.calls = gl.info.render.calls; this.tris = gl.info.render.triangles;
  }
}
