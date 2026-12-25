import * as THREE from '../../vendor/three.module.min.js';
import { LightField } from './light.js';
import { World } from './world.js';
import { Post } from './post.js';
import { Reveal } from './reveal.js';
import { Moments } from './moments.js';

const FOV = 28 * Math.PI / 180, TAN = Math.tan(FOV / 2);
// Pixel budget of the picture by quality: device pixel ratio cap and most pixels drawn.
const LEVELS = [{ dpr: 0.75, px: 0.55e6, aa: 0 }, { dpr: 1, px: 1.1e6, aa: 0 }, { dpr: 1.5, px: 2.2e6, aa: 0 }, { dpr: 2, px: 3.8e6, aa: 4 }];
const query = new URLSearchParams(globalThis.location?.search || '');

// Owns the WebGL context and the order of the passes:
// light field -> opaque scene -> copy (so blended things can read colour and depth) -> blended things -> post.
export class Renderer {
  constructor(canvas, opts = {}) {
    if (!canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })) {
      throw Object.assign(new Error('This game needs WebGL 2. Please update the browser or turn on hardware acceleration.'), { code: 'no-webgl2' });
    }
    this.canvas = canvas; this.opts = { shake: 1, flash: true, brightness: 1, ...opts };
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.gl.autoClear = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.toneMapping = THREE.NoToneMapping; this.gl.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 200);
    this.auto = { on: !query.has('manual') && !query.has('q'), slow: 0, fast: 0, last: 0, ceiling: 3, mean: 16, trial: null };
    this.quality = query.has('q') ? +query.get('q') : 2;
    this.shared = this.makeShared();
    this.off = new Set((query.get('off') || '').split(',')); // passes switched off, for measuring
    this.light = new LightField(this.gl, this.shared);
    this.world = new World(this.shared, this.gl);
    this.post = new Post(this.gl, this.shared, this.world.mats); this.reveal = new Reveal(this.shared); this.moments = new Moments(this.shared);
    this.opaque = new THREE.Scene(); this.over = new THREE.Scene();
    this.opaque.add(this.world.opaque); this.over.add(this.world.over, this.moments.group, this.reveal.mesh);
    this.copy = this.makeCopy();
    this.loadActors();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => this.restore());
    this.resize();
  }

  makeShared() {
    const v4 = () => ({ value: new THREE.Vector4(0, 0, 1, 1) });
    return {
      uniforms: {
        uLightColor: { value: null }, uLightDir: { value: null }, uLightRect: v4(), uAmbient: { value: new THREE.Vector3(0.012, 0.018, 0.026) }, uTime: { value: 0 },
        uScene: { value: null }, uDepth: { value: null }, uResolution: { value: new THREE.Vector2(1, 1) }, uNearFar: { value: new THREE.Vector2(1, 200) }, uCheap: { value: 0 }, // 1 at quality 0: shaders leave out what a phone can do without
        uView: v4(), // camera x, y (world, y down), visible width and height at z = 0
      },
      quality: this.quality, opts: this.opts,
      addLight: (l) => this.light.frameLights.push(l),
    };
  }

  // The actors file is written by someone else; the ship must still show without it.
  async loadActors() {
    try {
      const { Actors } = await import('./actors.js');
      this.actors = new Actors(this.shared); this.opaque.add(this.actors.opaque); this.over.add(this.actors.over); this.moments.fx = this.world.fx = this.actors.fx;
      if (this.sim) this.actors.setLevel(this.sim);
    } catch (e) { console.info('no actors yet:', e.message); }
  }

  setLevel(sim) {
    this.sim = sim;
    const a = sim.level.ambient || [0.012, 0.018, 0.026];
    // Levels give the light that is there with every lamp out; never less than what it takes to see a wall.
    this.shared.uniforms.uAmbient.value.set(0.016 + a[0] * 1.9, 0.021 + a[1] * 1.9, 0.028 + a[2] * 1.9);
    this.light.setLevel(sim); this.world.setLevel(sim); this.actors?.setLevel(sim); this.post.setLevel(sim); this.moments.setLevel(sim);
  }

  setQuality(q) { this.auto.on = false; this.applyQuality(q); }
  applyQuality(q) { this.quality = this.shared.quality = Math.max(0, Math.min(3, q | 0)); this.shared.uniforms.uCheap.value = this.quality ? 0 : 1; this.resize(); }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, q = LEVELS[this.quality];
    let k = Math.min(globalThis.devicePixelRatio || 1, q.dpr); k = Math.min(k, Math.sqrt(q.px / (w * h)));
    if (q.dpr < 1) k = Math.min(k, q.dpr);
    const pw = Math.max(2, Math.round(w * k)), ph = Math.max(2, Math.round(h * k));
    this.gl.setPixelRatio(1); this.gl.setSize(pw, ph, false);
    this.front?.dispose(); this.back?.dispose();
    const rt = (more) => new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, ...more });
    const depth = () => Object.assign(new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.front = rt({ depthTexture: depth(), samples: q.aa }); this.back = rt();
    const u = this.shared.uniforms; u.uScene.value = this.front.texture; u.uDepth.value = this.front.depthTexture; u.uResolution.value.set(pw, ph);
    this.post.resize(pw, ph);
  }

  restore() {
    this.lost = false;
    this.light = new LightField(this.gl, this.shared); this.world.baker.again();
    this.resize(); if (this.sim) this.setLevel(this.sim);
  }

  makeCopy() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0]), 3));
    const u = this.shared.uniforms, mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uScene: u.uScene, uDepth: u.uDepth }, depthFunc: THREE.AlwaysDepth,
      vertexShader: 'void main() { gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D uScene; uniform highp sampler2D uDepth; out vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy); o = texelFetch(uScene, p, 0); gl_FragDepth = texelFetch(uDepth, p, 0).r; }',
    });
    const s = new THREE.Scene(), m = new THREE.Mesh(g, mat); m.frustumCulled = false; s.add(m);
    return s;
  }

  // 1 unit at z = 0 is exactly view.scale pixels. `sway` slides the eye without moving the play plane.
  aimCamera(view) {
    const h = view.h / view.scale, w = view.w / view.scale, d = h / 2 / TAN, cam = this.camera, [sx, sy] = this.world.sway || [0, 0], shake = this.post.shake || [0, 0];
    cam.near = Math.max(1, d - 8); cam.far = d + 60; cam.fov = 28; cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -(2 * sx) / w; cam.projectionMatrix.elements[9] = -(2 * sy) / h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.position.set(view.x + sx + shake[0], -view.y + sy + shake[1], d); cam.rotation.z = this.shared.mood.roll;
    this.shared.uniforms.uNearFar.value.set(cam.near, cam.far); this.shared.uniforms.uView.value.set(view.x, view.y, w, h);
  }

  frame(sim, events, dt, view) {
    if (this.lost || !(view.w > 0) || !this.front) return;
    this.lastView = view; if (this.auto.on) this.watchSpeed();
    const { gl, off } = this, u = this.shared.uniforms;
    gl.info.reset(); u.uTime.value = sim.t;
    this.world.frame(sim, events, dt, view); this.actors?.frame(sim, events, dt, view); this.moments.frame(sim, events, dt, view);
    if (!off.has('light')) this.light.frame(sim, events, dt, view);
    this.world.lampGlow?.(this.light.lampGlow);
    this.post.begin(sim, events, dt); this.reveal.frame(sim, view); this.aimCamera(view);
    gl.setClearColor(0, 1); gl.setRenderTarget(this.front); gl.clear(true, true, false);
    if (!off.has('opaque')) gl.render(this.opaque, this.camera);
    gl.setRenderTarget(this.back); gl.render(this.copy, this.camera);
    if (!off.has('over')) gl.render(this.over, this.camera);
    this.post.frame(sim, events, dt, view, this.back.texture, off);
    this.calls = gl.info.render.calls;
  }

  // Real frame time decides the quality. Falls fast, climbs slowly, and never climbs back to a level that failed.
  // If a lower level is no faster, pixels were not the problem (a 30 Hz screen, a busy processor): go back and leave it.
  watchSpeed() {
    const now = performance.now(), a = this.auto, ms = now - a.last; a.last = now;
    if (ms > 250) return; // a pause or a tab switch, not a slow frame
    a.mean += (ms - a.mean) * 0.03;
    if (a.trial && (a.trial.left -= ms) < 0) {
      const helped = a.mean < a.trial.mean * 0.92; a.trial = null;
      if (!helped) { a.on = false; this.applyQuality(this.quality + 1); return; }
    }
    a.slow = ms > 23 ? a.slow + ms : Math.max(0, a.slow - ms * 0.7); a.fast = ms < 18.5 ? a.fast + ms : a.fast * 0.9;
    if (a.slow > 1200 && this.quality > 0 && !a.trial) { a.ceiling = this.quality - 1; a.slow = a.fast = 0; a.trial = { mean: a.mean, left: 3500 }; this.applyQuality(this.quality - 1); }
    else if (a.fast > 9000 && this.quality < a.ceiling) { a.fast = 0; this.applyQuality(this.quality + 1); }
  }
}
