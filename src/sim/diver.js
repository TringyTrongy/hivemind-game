import { DT, clamp, damp } from '../config.js';
import { moveBox } from './grid.js';
import { useDevice } from './things.js';

// The Dive is played as a person. A level with `playAs: 'humanId'` starts in that person and stays there:
// no body, no minds, no danger. The hidden body goes along so that zones, the map and the camera work as always.
const WALK = 1.75, SINK = 1.25, FAST = 2.1, HOVER = 0.3, HOP = 3.9;

export function startDive(sim, id) {
  const h = sim.byId(id);
  if (!h) return;
  h.diver = h.host = h.lampOn = true; h.state = 'host'; h.job = 'idle'; h.pose = 'stand';
  sim.playAs = id; sim.creature.hidden = true;
  sim.control = { mode: 'host', id, ids: [id] };
}

export function stepDiver(sim, input, pressed) {
  const h = sim.byId(sim.playAs), cr = sim.creature, wet = !!sim.waterAt(h.x, h.y - h.h / 2);
  const mx = Math.abs(input.mx) > 0.15 ? clamp(input.mx, -1, 1) : 0, my = input.my || 0;
  h.vx += (mx * WALK - h.vx) * damp(h.onGround ? 6 : 2.2, DT);
  if (mx) h.face = Math.sign(mx);
  const sink = wet ? (my > 0.3 ? FAST : my < -0.3 ? HOVER : SINK) : 14;
  h.vy += (sink - h.vy) * damp(wet ? 1.7 : 2, DT);
  if (h.onGround && wet && (my < -0.5 || ledgeAhead(sim, h, mx))) h.vy = -HOP;
  const was = h.vy, hit = moveBox(sim.propSolid, sim.grid.stands, h, DT);
  if (hit.floor && !h.onGround && was > 0.8) sim.emit('footstep', h.x, h.y, { id: h.id, heavy: true });
  h.onGround = hit.floor;
  h.aim = Math.atan2(input.ay - (h.y - h.h * 0.8), input.ax - h.x);
  const moving = Math.abs(h.vx) > 0.25;
  if (h.onGround && moving) {
    const before = Math.floor(h.phase / Math.PI);
    h.phase += DT * 4.2;
    if (Math.floor(h.phase / Math.PI) !== before) sim.emit('footstep', h.x, h.y, { id: h.id });
  }
  h.pose = !h.onGround ? 'swim' : moving ? 'walk' : 'stand';
  if (h.bark && (h.bark.t -= DT) <= 0) h.bark = null;
  if (pressed.use) touch(sim, h);
  cr.x = h.x; cr.y = h.y - 1; cr.vx = h.vx; cr.vy = h.vy;
}

function ledgeAhead(sim, h, mx) {
  if (!mx) return false;
  const c = Math.floor(h.x + Math.sign(mx) * (h.w / 2 + 0.15)), r = Math.floor(h.y - 0.1), free = (n) => !sim.propSolid(c, r - n) && !sim.propSolid(Math.floor(h.x), r - n);
  return sim.propSolid(c, r) && free(1) && free(2) && free(3);
}

function touch(sim, h) {
  const near = sim.devices.filter((d) => Math.abs(d.x - h.x) < 2.2 + d.w / 2 && Math.abs(d.y - h.y + 1.2) < 2.2 + d.h / 2);
  near.sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x));
  if (near[0]) useDevice(sim, near[0], h);
}
