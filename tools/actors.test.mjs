// Plays every level with a drunk player and draws the actors without a screen: nothing may throw, nothing may be NaN, and it must be quick.
// node tools/actors.test.mjs [levelId] [seconds]
import { performance } from 'node:perf_hooks';
import { Vector2, Vector3, Vector4 } from '../vendor/three.module.min.js';
import { createSim } from '../src/sim/sim.js';
import { makeView } from '../src/camera.js';
import { LEVELS } from '../src/levels/index.js';
import { Actors } from '../src/render/actors.js';

const only = process.argv[2], seconds = +(process.argv[3] || 40), v = (value) => ({ value });
const lights = [], shared = { quality: +(process.env.Q || 3), addLight: (l) => lights.push(l), uniforms: { uLightColor: v(null), uLightDir: v(null), uLightRect: v(new Vector4()), uAmbient: v(new Vector3()), uTime: v(0), uScene: v(null), uDepth: v(null), uResolution: v(new Vector2()), uView: v(new Vector4()) } };
const actors = new Actors(shared), bad = (a) => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return i; return -1; };
let failed = 0;
for (const def of LEVELS.filter((l) => !only || l.id === only)) {
  const sim = createSim(def, { profile: { mass: 8, powers: ['thread', 'surge', 'dim', 'chorus'] } }); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  actors.setLevel(sim); let input = {}, events = [], spent = 0, worst = 0, frames = 0, most = 0, reported = new Set();
  const complain = (what) => { if (!reported.has(what)) { reported.add(what); failed++; console.log(`  ${def.id}: ${what} at ${sim.t.toFixed(1)}s`); } };
  for (let i = 0; i < seconds * 60; i++) {
    if (i % 25 === 0) { const cr = sim.creature, prey = sim.humans.filter((h) => !h.gone).sort((a, b) => Math.hypot(a.x - cr.x, a.y - cr.y) - Math.hypot(b.x - cr.x, b.y - cr.y))[0], close = prey && rnd() < 0.6; input = { mx: rnd() * 2.4 - 1.2, my: rnd() * 2.4 - 1.2, ax: close ? prey.x : cr.x + rnd() * 10 - 5, ay: close ? prey.y - 1 : cr.y + rnd() * 10 - 5, grab: rnd() < 0.5, thread: rnd() < 0.3, surge: rnd() < 0.2, dim: rnd() < 0.15, hum: rnd() < 0.2, use: rnd() < 0.2, fire: rnd() < 0.3, shed: rnd() < 0.05, release: rnd() < 0.05, cycle: rnd() < 0.05 }; }
    sim.step(input); events.push(...sim.events); if (sim.status === 'exit') break;
    if (i % 2) continue;
    if (i === 1200 && sim.saved) sim.respawn();
    const view = makeView(sim, 1280, 720), t0 = performance.now(); shared.uniforms.uTime.value = sim.t; lights.length = 0;
    try { actors.frame(sim, events, 1 / 30, view); } catch (e) { complain(e.stack.split('\n').slice(0, 3).join(' ')); }
    const ms = performance.now() - t0; if (frames > 30) { spent += ms; worst = Math.max(worst, ms); } frames++; events = []; most = Math.max(most, lights.length);
    if (bad(actors.people.data) >= 0) complain('NaN in bones'); if (bad(actors.creature.under.data) >= 0 || bad(actors.creature.front.data) >= 0) complain('NaN in ribbons');
    if (bad(actors.fx.s.p.subarray(0, actors.fx.s.live * 22)) >= 0) complain('NaN in particles'); if (actors.props.rows && bad(actors.props.rows) >= 0) complain('NaN in props');
    if (lights.some((l) => !(l.x + l.y + l.r + (l.intensity ?? 1) < 1e9) || !(l.r > 0))) complain('bad light');
  }
  console.log(`${def.id.padEnd(10)} ${frames} frames, ${(spent / Math.max(1, frames - 31)).toFixed(2)} ms each, worst ${worst.toFixed(1)}, lights up to ${most}, eaten ${sim.stats.eaten}, deaths ${sim.stats.deaths}`);
}
process.exit(failed ? 1 : 0);
