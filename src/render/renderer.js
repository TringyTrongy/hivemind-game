import * as THREE from '../../vendor/three.module.min.js';
import { LightField } from './light.js';
import { World } from './world.js';
import { Post } from './post.js';
import { Reveal } from './reveal.js';
import { Moments } from './moments.js';

const FOV = 28 * Math.PI / 180, TAN = Math.tan(FOV / 2);
// Pixel budget of the picture by quality: device pixel ratio cap and most pixels drawn.
const LEVELS = [{ dpr: 1, px: 0.42e6, aa: 0 }, { dpr: 1.5, px: 0.95e6, aa: 0 }, { dpr: 1.75, px: 2.2e6, aa: 0 }, { dpr: 2, px: 3.8e6, aa: 4 }];
const SLOW = 23, FAST = 18.5; // milliseconds a frame: below 45 pictures a second is slow, 55 and more is fast
const query = new URLSearchParams(globalThis.location?.search || '');

// Owns the WebGL context and the order of the passes:
// light field -> opaque scene -> copy (so blended things can read colour and depth) -> blended things -> post.
// At quality 0 there is no copy: blended things go straight onto the picture and do without looking through themselves.
export class Renderer {
  constructor(canvas, opts = {}) {
    if (!canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })) {
      throw Object.assign(new Error('This game needs WebGL 2. Please update the browser or turn on hardware acceleration.'), { code: 'no-webgl2' });
    }
    this.canvas = canvas; this.opts = { shake: 1, flash: true, brightness: 1, ...opts };
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.gl.autoClear = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.toneMapping = THREE.NoToneMapping; this.gl.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 200);
    this.auto = { on: !query.has('manual') && !query.has('q'), slow: 0, fast: 0, last: 0, ceiling: 3, mean: 16, trial: null, settle: 600 };
    this.quality = query.has('q') ? +query.get('q') : query.has('manual') ? 2 : this.firstGuess();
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
        uScene: { value: null }, uDepth: { value: null }, uResolution: { value: new THREE.Vector2(1, 1) }, uNearFar: { value: new THREE.Vector2(1, 200) }, uCheap: { value: this.quality ? 0 : 1 }, // 1 at quality 0: shaders leave out what a phone can do without
        uView: v4(), // camera x, y (world, y down), visible width and height at z = 0
      },
      quality: this.quality, opts: this.opts,
      addLight: (l) => this.light.frameLights.push(l),
    };
  }

  // Phones start one step down; a machine that draws with its processor starts at the bottom.
  firstGuess() {
    const nav = globalThis.navigator || {}, phone = nav.userAgentData?.mobile ?? (globalThis.matchMedia?.('(pointer: coarse)').matches && !globalThis.matchMedia?.('(any-pointer: fine)').matches);
    const gl = this.gl.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name) || (phone && nav.deviceMemory && nav.deviceMemory <= 2)) return 0;
    return phone ? 1 : 2;
  }

  // The actors file is written by someone else; the ship must still show without it.
  async loadActors() {
    try {
      const { Actors } = await import('./actors.js');
      this.actors = new Actors(this.shared); this.opaque.add(this.actors.opaque); this.over.add(this.actors.over); this.moments.fx = this.world.fx = this.actors.fx;
      if (this.sim) { this.actors.setLevel(this.sim); this.warm = true; }
    } catch (e) { console.info('no actors yet:', e.message); }
  }

  setLevel(sim) {
    this.sim = sim;
    const a = sim.level.ambient || [0.012, 0.018, 0.026];
    // Levels give the light that is there with every lamp out; never less than what it takes to see a wall.
    this.shared.uniforms.uAmbient.value.set(0.016 + a[0] * 1.9, 0.021 + a[1] * 1.9, 0.028 + a[2] * 1.9);
    this.light.setLevel(sim); this.world.setLevel(sim); this.actors?.setLevel(sim); this.post.setLevel(sim); this.moments.setLevel(sim);
    this.warm = true; this.auto.settle = 600;
  }

  // Before the first picture of a level: hand every program to the driver at once, then draw everything there is, seen or not, into a corner,
  // so that nothing has to be compiled or uploaded in the middle of the first explosion.
  warmUp() {
    this.warm = false; const { gl } = this, hidden = [], still = [];
    for (const s of [this.opaque, this.over]) s.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { still.push(o); o.frustumCulled = false; } });
    try {
      for (const s of [this.opaque, this.over, this.copy, this.light.lights, this.light.bounce, this.light.apply, this.light.water, ...this.post.scenes()]) gl.compile(s, this.camera);
      for (const [s, rt] of [[this.opaque, this.front], [this.over, this.quality ? this.back : this.front]]) { this.bindScene(s === this.over); rt.scissorTest = true; rt.scissor.set(0, 0, 4, 4); gl.setRenderTarget(rt); gl.render(s, this.camera); rt.scissorTest = false; rt.scissor.set(0, 0, rt.width, rt.height); }
    } finally { for (const o of hidden) o.visible = false; for (const o of still) o.frustumCulled = true; }
  }

  // What blended things see through themselves. Without a copy they get an empty picture: a texture may not be read while it is drawn on.
  bindScene(blending) { const u = this.shared.uniforms, none = blending && !this.quality; u.uScene.value = none ? this.nothing : this.front.texture; u.uDepth.value = none ? this.nothing : this.front.depthTexture; }

  setQuality(q) { this.auto.on = false; this.applyQuality(q); }
  applyQuality(q) { this.quality = this.shared.quality = Math.max(0, Math.min(3, q | 0)); this.shared.uniforms.uCheap.value = this.quality ? 0 : 1; this.resize(); }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, q = LEVELS[this.quality];
    let k = Math.min(globalThis.devicePixelRatio || 1, q.dpr); k = Math.min(k, Math.sqrt(q.px / (w * h)));
    if (q.dpr < 1) k = Math.min(k, q.dpr);
    const pw = Math.max(2, Math.round(w * k)), ph = Math.max(2, Math.round(h * k));
    this.gl.setPixelRatio(1); this.gl.setSize(pw, ph, false);
    this.cssW = w; this.cssH = h; this.front?.dispose(); this.back?.dispose();
    const rt = (more) => new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, ...more });
    const depth = () => Object.assign(new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.front = rt({ depthTexture: depth(), samples: q.aa }); this.back = this.quality ? rt() : null; this.nothing ||= Object.assign(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), { needsUpdate: true });
    this.bindScene(false); this.shared.uniforms.uResolution.value.set(pw, ph);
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
    if (view.w !== this.cssW || view.h !== this.cssH) this.resize(); // turned phones and split screens do not always say so
    this.lastView = view; if (this.auto.on) this.watchSpeed();
    const { gl, off } = this, u = this.shared.uniforms;
    gl.info.reset(); u.uTime.value = sim.t;
    this.world.frame(sim, events, dt, view); this.actors?.frame(sim, events, dt, view); this.moments.frame(sim, events, dt, view);
    if (!off.has('light')) this.light.frame(sim, events, dt, view);
    this.world.lampGlow?.(this.light.lampGlow);
    this.post.begin(sim, events, dt); this.reveal.frame(sim, view); this.aimCamera(view); if (this.warm) this.warmUp();
    gl.setClearColor(0, 1); gl.setRenderTarget(this.front); gl.clear(true, true, false);
    if (!off.has('opaque')) gl.render(this.opaque, this.camera);
    if (this.back) { gl.setRenderTarget(this.back); gl.render(this.copy, this.camera); }
    this.bindScene(true); if (!off.has('over')) gl.render(this.over, this.camera);
    this.bindScene(false); this.post.frame(sim, events, dt, view, (this.back || this.front).texture, off);
    this.calls = gl.info.render.calls;
  }

  // Real frame time decides the quality. Falls within a second or so, climbs slowly, and never climbs back to a level that failed.
  // If a lower level is no faster, pixels were not the problem (a 30 Hz screen, a busy processor): go back and leave it.
  watchSpeed() {
    const now = performance.now(), a = this.auto, ms = now - a.last; a.last = now;
    if (ms > 700 || globalThis.document?.hidden || (a.settle = Math.max(0, a.settle - ms)) > 0) return; // a pause, or the first moments of a level or of a new size
    a.mean += (ms - a.mean) * Math.min(0.25, ms / 400);
    if (a.trial && (a.trial.left -= ms) < 0) {
      const helped = a.mean < a.trial.mean * 0.92, from = a.trial.from; a.trial = null;
      if (!helped) { a.on = false; this.applyQuality(from); return; }
    }
    a.slow = ms > SLOW ? a.slow + ms : Math.max(0, a.slow - ms * 0.7); a.fast = ms < FAST ? a.fast + ms : a.fast * 0.9;
    if (a.slow > 900 && this.quality > 0 && !a.trial) this.step(a.mean > 60 ? this.quality - 2 : this.quality - 1);
    else if (a.fast > 9000 && this.quality < a.ceiling) { a.fast = 0; this.applyQuality(this.quality + 1); }
  }
  step(to) { const a = this.auto, from = this.quality; a.ceiling = from - 1; a.slow = a.fast = 0; a.trial = { mean: a.mean, left: a.mean > 40 ? 900 : 1800, from }; this.applyQuality(to); a.settle = 120; }
}
