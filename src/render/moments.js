// The set pieces: water bursting out of a broken tank, shafts of light through an opening hull, the great pulse of a first meal, a ship that heels over.
// They follow from what the sim does, so any level gets them; a few belong to one deck and are listed in SCENES.
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_GLSL, NOISE_GLSL, SCENE_GLSL } from './glsl.js';

const RAYS = 10, GUSHES = 2, G = 22;
const { min, max, abs, sin, cos, sqrt, exp, PI, random } = Math;
const smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const RAY_VERT = /* glsl */ `
attribute vec4 aAt, aShape, aHue; varying vec2 vQ; varying vec4 vHue; varying float vSeed;   // (x, y, angle, length) (width here, width there, seed, z) (rgb, power)
void main() {
  float s = position.y, c = cos(aAt.z), n = sin(aAt.z); vec2 along = vec2(c, n), side = vec2(-n, c);
  vec2 w = aAt.xy + along * s * aAt.w + side * position.x * mix(aShape.x, aShape.y, s); vQ = vec2(position.x, s); vHue = aHue; vSeed = aShape.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(w.x, -w.y, aShape.w, 1.0);
}`;
const RAY_FRAG = /* glsl */ `
uniform float uTime; varying vec2 vQ; varying vec4 vHue; varying float vSeed;
${NOISE_GLSL}
void main() {
  float a = abs(vQ.x), beams = 0.45 * vnoise(vec2(vQ.x * 7.0 + vSeed * 31.0, uTime * 0.23)) + 0.55 * vnoise(vec2(vQ.x * 19.0 - vSeed * 11.0, uTime * 0.41));
  float k = smoothstep(1.0, 0.25, a) * pow(1.0 - vQ.y, 1.4) * smoothstep(0.0, 0.06, vQ.y) * (0.25 + 1.5 * beams * beams);
  gl_FragColor = vec4(vHue.rgb * vHue.a * k, 1.0);
}`;

// A sheet of water that leaves a hole at speed uJump.x and falls: between two parabolas until it meets the floor, then it runs.
const GUSH_VERT = 'uniform vec4 uBox; varying vec2 vW; void main() { vW = mix(uBox.xy, uBox.zw, position.xy * 0.5 + 0.5); gl_Position = projectionMatrix * viewMatrix * vec4(vW.x, -vW.y, 0.42, 1.0); }';
const GUSH_FRAG = LIGHT_GLSL + SCENE_GLSL + NOISE_GLSL + /* glsl */ `
uniform vec4 uHole, uJump; uniform float uTime, uCheap; varying vec2 vW;        // hole: x, top, bottom, side; jump: speed, floor y, age, strength
void main() {
  float dx = (vW.x - uHole.x) * uHole.w, v = uJump.x, front = v * uJump.z * 1.25; if (dx < -0.1) discard;
  float fall = 11.0 * dx * dx / (v * v), row = vW.y - fall, n = fbm(vec2(dx * 0.55 - uTime * v * 0.55, row * 1.5)), n2 = fbm(vec2(dx * 0.9 - uTime * v * 0.9 + 7.0, row * 5.5 + n * 2.0));
  float top = uHole.y + fall * 0.55 + (n - 0.5) * 0.9 * min(1.0, dx), bottom = min(uHole.z + fall * 1.25, uJump.y);
  // On the floor it runs on as a low, breaking wave.
  float reach = sqrt(max(0.0, uJump.y - uHole.z) / 13.7) * v, run = max(0.0, dx - reach), low = uJump.y - (0.25 + 1.5 * exp(-run * 0.30) + 0.5 * (n2 - 0.4)) * smoothstep(front, front - 3.0, dx);
  top = min(mix(top, low, smoothstep(0.0, 2.5, run)), uJump.y);
  float inside = smoothstep(0.0, 0.22, vW.y - top) * smoothstep(0.0, 0.12, bottom - vW.y + 0.1) * smoothstep(front, front - 1.2, dx + (n2 - 0.5) * 1.6), a = inside * uJump.w; if (a < 0.01) discard;
  float rim = smoothstep(0.55, 0.0, vW.y - top) + 0.7 * smoothstep(0.5, 0.0, abs(vW.y - bottom)) * smoothstep(uJump.y - 1.6, uJump.y, vW.y), foam = smoothstep(0.52, 0.98, n2 * 0.75 + n * 0.30 + 0.45 * rim + 0.12 * smoothstep(front - 4.0, front, dx));
  vec2 uv = sceneUv(); vec3 back = sceneAt(uv + (vec2(n, n2) - 0.5) * 0.035), l = lightAt(vW); l = l / (1.0 + 0.35 * l);
  vec3 c = back * vec3(0.34, 0.66, 0.68) + (l + uAmbient * 2.0) * vec3(0.05, 0.20, 0.21) * (0.6 + 0.8 * n) + (l * 0.85 + vec3(0.02, 0.035, 0.04)) * foam * vec3(0.72, 0.95, 0.96) + l * pow(n2, 5.0) * 2.5;
  gl_FragColor = vec4(c * a, a * (1.0 - 0.5 * uCheap * (1.0 - foam)));
}`;

// What one deck does by itself. `m` offers rays(slot, ...), light(...), heel(angle).
const SCENES = {
  // Two steel leaves draw back and the light of the deep comes in from below, first a seam, then all of it.
  moonpool(sim, m, t) {
    const d = m.door ||= sim.doors.find((q) => q.id === 'floor'); if (!d || (d.open < 0.01 && !sim.flags.open)) return;
    const k = smooth(0, 0.9, d.broken ? 1 : d.open), swell = 1 + 0.12 * sin(t * 0.9) + 0.06 * sin(t * 2.3), cold = [0.30, 0.86, 1.0], pale = [0.62, 0.92, 1.0], violet = [0.52, 0.42, 1.0], w = 0.4 + 6.6 * k;
    m.since += m.dt; const burst = 1 + 1.2 * exp(-m.since * 0.55), far = sim.creature.y > 40 ? max(0, 1 - (sim.creature.y - 40) / 18) : 1;
    m.rays(d.x, 38.5, -PI / 2, 33, w, w * 2.4, cold, 0.30 * k * burst * swell * far, 0.1, -1.2); m.rays(d.x - 2, 37, -PI / 2 - 0.2, 30, w * 0.5, w * 1.2, violet, 0.20 * k * burst * far, 0.5, 0.35); m.rays(d.x + 1.5, 37, -PI / 2 + 0.16, 32, w * 0.4, w * 1.1, pale, 0.20 * k * burst * swell * far, 0.8, 0.5);
    const cr = sim.creature; if (sim.flags.under && cr.alive) { // on the way down it is a lamp of its own
      m.open = min(1, (m.open || 0) + m.dt * 0.35); for (let i = 0; i < 6; i++) m.rays(cr.x, cr.y, i * 1.0472 + 0.5 * sin(t * 0.17 + i * 2) + t * 0.05, 6.5 + 2.5 * sin(t * 0.5 + i * 1.7), 0.1, 1.1 + 0.6 * sin(i * 2.2), [cold, violet, pale][i % 3], 0.16 * m.open, i * 0.21, -0.6);
    }
    m.light(d.x, 33.5, 30, cold, 1.25 * k * burst * swell * far, 'pool'); m.light(d.x, 24, 17, pale, 0.25 * k * burst * far, 'poolb');
  },
};

export class Moments {
  constructor(shared) {
    this.shared = shared; this.group = new THREE.Group(); shared.mood = { roll: 0, pulse: 0, dip: 0 };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = ['aAt', 'aShape', 'aHue'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(RAYS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.beams = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: shared.uniforms.uTime }, vertexShader: RAY_VERT, fragmentShader: RAY_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.beams.frustumCulled = false; this.beams.renderOrder = 4; this.group.add(this.beams);
    this.gushes = Array.from({ length: GUSHES }, () => {
      const own = { uBox: { value: new THREE.Vector4() }, uHole: { value: new THREE.Vector4() }, uJump: { value: new THREE.Vector4(1, 0, 0, 0) } };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...shared.uniforms, ...own }, vertexShader: GUSH_VERT, fragmentShader: GUSH_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
      mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false; this.group.add(mesh); return { mesh, own, on: false };
    });
  }
  setLevel(sim) { this.sim = sim; this.waves = []; this.n = 0; this.door = null; this.since = this.open = 0; this.heel = 0; this.heelTo = 0; this.dark = 0; this.meals = this.minds = this.loose = 0; for (const g of this.gushes) { g.on = false; g.mesh.visible = false; } Object.assign(this.shared.mood, { roll: 0, pulse: 0, dip: 0 }); }

  rays(x, y, angle, length, w0, w1, color, power, seed = 0, z = 0.3) {
    if (this.n >= RAYS || power < 0.003) return; const j = this.n++ * 4, [a, b, c] = this.at;
    a.array[j] = x; a.array[j + 1] = y; a.array[j + 2] = angle; a.array[j + 3] = length; b.array[j] = w0; b.array[j + 1] = w1; b.array[j + 2] = seed; b.array[j + 3] = z; c.array[j] = color[0]; c.array[j + 1] = color[1]; c.array[j + 2] = color[2]; c.array[j + 3] = power;
  }
  light(x, y, r, color, intensity, key) { if (intensity > 0.01) this.shared.addLight({ x, y, r, color, intensity, soft: 0.8, z: 1.4, key: key && 'moment' + key, bodies: true }); }
  // A ring of light that runs outward from a point and dies.
  wave(x, y, color, power, reach, life) { if (this.waves.length > 5) this.waves.shift(); this.waves.push({ x, y, color, power, reach, life, t: 0 }); }

  frame(sim, events, dt, view) {
    this.dt = dt; this.n = 0; const mood = this.shared.mood, t = sim.t;
    for (const e of events) this.on(e, sim, view);
    for (const w of this.waves) {
      w.t += dt; const k = w.t / w.life; if (k >= 1) continue; const f = (1 - k) ** 2; this.light(w.x, w.y, 2 + w.reach * (1 - (1 - min(1, k * 1.8)) ** 3), w.color, w.power * f);
      for (let i = 0; i < 5; i++) this.rays(w.x, w.y, i * 1.2566 + 0.35 * sin(w.x + i * 7) + w.t * 0.25, w.reach * 0.55 * (0.7 + 0.3 * sin(i * 5.1 + w.x)), 0.05, 0.9 + 0.5 * sin(i * 3.3) ** 2, w.color, w.power * 0.22 * f * smooth(0, 0.08, k), i * 0.17, 0.5);
    }
    if (this.waves.length && this.waves[0].t >= this.waves[0].life) this.waves.shift();
    for (const g of this.gushes) if (g.on) this.pour(g, dt);
    SCENES[sim.level.id]?.(sim, this, t);
    // A ship that turns leans on it, slowly, and comes back slower.
    this.heelTo *= exp(-dt * 0.35); this.heel += (this.heelTo - this.heel) * (1 - exp(-dt * 1.1)); mood.roll = this.heel;
    mood.pulse *= exp(-dt * 3.2);
    const off = sim.engine === false ? 1 : 0; if (off && this.ran) this.dark = 1; this.ran = !off; this.dark = max(0, this.dark - dt / 3.5); mood.dip = this.dark; // all lamps stagger when the engine dies
    if (this.loose > 0) { this.loose -= dt; this.crumble(sim, view); }
    for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.beams.geometry.instanceCount = this.n;
  }

  on(e, sim, view) {
    if (e.type === 'eat') { const first = this.meals++ === 0 && (sim.stats?.eaten ?? 9) <= 1; this.wave(e.x, e.y, first ? [0.62, 0.90, 1] : [0.40, 0.85, 1], first ? 2.6 : 1.1, first ? 17 : 9, first ? 1.9 : 0.9); this.shared.mood.pulse = first ? 0.8 : 0.3; }
    else if (e.type === 'feast' && e.start !== false) { this.wave(e.x, e.y, [0.55, 0.85, 1], 1.3, 16, 1.5); this.shared.mood.pulse = 0.45; }
    else if (e.type === 'thread_in') { const first = this.minds++ === 0 && (sim.stats?.threaded ?? 9) <= 1; this.wave(e.x, e.y, [0.62, 0.42, 1], first ? 1.2 : 0.6, first ? 14 : 7, first ? 1.7 : 0.8); if (first) this.shared.mood.pulse = 0.25; }
    else if (e.type === 'explode') this.shared.mood.pulse = 0.7;
    else if (e.type === 'nest_wake') this.wave(e.x, e.y, [0.25, 0.85, 1], 1.2, 13, 1.6);
    else if (e.type === 'door_break' && e.kind === 'glass') this.burst(e, sim);
    else if (e.type === 'engine' && e.on === false) { this.heelTo = 0.018; this.shared.mood.pulse = 0.5; this.loose = 3; this.wave(e.x, e.y + 5, [1, 0.38, 0.12], 1.8, 26, 2.8); } // the last of its heat goes out through the hull
    else if (e.type === 'shake' && sim.level.id === 'bridge' && (e.amount ?? 0) >= 0.5) { this.heelTo = 0.055; this.loose = 2; } // the helm goes over
    else if (e.type === 'explode' || (e.type === 'shake' && (e.amount ?? 0) >= 0.35)) this.loose = max(this.loose, 0.9);
  }

  // The whole ship jumps: dust and flakes of paint come down from every ceiling in sight.
  crumble(sim, view) {
    const fx = this.fx, w = view.w / view.scale, h = view.h / view.scale, g = sim.grid; if (!fx) return;
    for (let n = 0; n < 2; n++) {
      const c = Math.floor(view.x + (random() - 0.5) * w); let r = Math.floor(view.y + (random() - 0.5) * h); if (g.solid(c, r) || g.backAt(c, r) !== 0) continue; while (r > 0 && !g.solid(c, r - 1)) r--; if (r < view.y - h / 2 - 1) continue;
      const x = c + random(); fx.smoke(x, r + 0.1, 2, 0.3, 0.22, [0.42, 0.40, 0.37], 0.30, 1.6, { grav: 3, vy: 0.8, grow: 1.6 }); if (random() < 0.4) fx.scrap(x, r + 0.1, 1, 0.6, [0.3, 0.28, 0.25], 0, 0.3);
    }
  }

  // A pane that held water back is gone: the water stands there for a moment, and then it is everywhere.
  burst(e, sim) {
    const w = (e.w || 1), h = (e.h || 2); if (w > h) return;
    const pool = sim.waters.find((p) => e.y - h / 2 < p.y1 + 0.5 && e.y + h / 2 > p.y0 && (abs(p.x1 - (e.x - w / 2)) < 1.3 || abs(p.x0 - (e.x + w / 2)) < 1.3) && p.level < e.y + h / 2 - 1); if (!pool) return;
    const side = e.x > (pool.x0 + pool.x1) / 2 ? 1 : -1, x = side > 0 ? pool.x1 : pool.x0, bottom = min(pool.y1, e.y + h / 2); let floor = bottom; const c = Math.floor(e.x + side * (w / 2 + 1.5)); while (floor < bottom + 14 && !sim.grid.solid(c, Math.floor(floor + 0.01))) floor++;
    let end = 0; while (end < 26 && !sim.grid.solid(Math.floor(e.x + side * (w / 2 + 1 + end)), Math.floor(floor - 1))) end++;
    const g = this.gushes.find((q) => !q.on) || this.gushes[0]; Object.assign(g, { on: true, t: 0, pool, x, side, bottom, floor, end: x + side * (w + 1 + end), first: pool.level, fade: 1 }); g.mesh.visible = true; this.shared.mood.pulse = 0.4;
    g.own.uBox.value.set(min(x, g.end), pool.level - 1, max(x, g.end), floor);
  }
  pour(g, dt) {
    g.t += dt; const head = max(0, g.bottom - g.pool.level), v = max(2.5, 0.55 * sqrt(2 * G * head) + 2); if (head < 0.25 || g.t > 14) g.fade -= dt * 0.8; if (g.fade <= 0) { g.on = false; g.mesh.visible = false; return; }
    g.own.uHole.value.set(g.x, min(g.pool.level + 0.15, g.bottom - 0.2), g.bottom, g.side); g.own.uJump.value.set(v, g.floor, g.t, 0.92 * g.fade);
    const fx = this.fx; if (!fx) return; const reach = sqrt(max(0, g.floor - g.bottom) / 13.7) * v, n = g.fade * min(1, head / 4); // spray where it lands and mist above
    for (let i = 0; i < 3; i++) { if (random() > n) continue; const x = g.x + g.side * min(abs(g.end - g.x) - 0.5, reach + random() * 5 * min(1, g.t)); fx.drops(x, g.floor - 0.3, 3, 9); fx.smoke(x, g.floor - 0.5, 1, 1.5, 0.7, [0.72, 0.84, 0.86], 0.22, 0.9, { vx: g.side * 4, grav: -0.6 }); }
  }
  dispose() { this.beams.geometry.dispose(); this.beams.material.dispose(); for (const g of this.gushes) { g.mesh.geometry.dispose(); g.mesh.material.dispose(); } }
}
