import { DEFAULTS } from './save.js';
import { Pad } from './ui/pad.js';
import { nearestTarget, assistShot, reachOf, drivenHost, drivenRov } from './ui/aim.js';

// Physical controls have names: 'KeyE', 'Mouse0', 'Pad7', 'Touch:reach'. Actions list the ones that trigger them.
// `key` is the part the player may change.
export const ACTIONS = {
  up: { when: 'both', key: 'KeyW', more: ['ArrowUp'] }, left: { when: 'both', key: 'KeyA', more: ['ArrowLeft'] },
  down: { when: 'both', key: 'KeyS', more: ['ArrowDown'] }, right: { when: 'both', key: 'KeyD', more: ['ArrowRight'] },
  flow: { when: 'body', more: ['Mouse0'] },
  reach: { when: 'body', key: 'KeyR', more: ['Mouse2', 'Pad7', 'Touch:reach'] },
  eat: { when: 'body', key: 'KeyF', more: ['Pad2'] },
  thread: { when: 'body', key: 'KeyE', more: ['Mouse1', 'Pad6', 'Touch:thread'] },
  surge: { when: 'body', key: 'Space', more: ['Mouse4', 'Pad0', 'Touch:surge'] },
  dim: { when: 'body', key: 'ShiftLeft', more: ['ShiftRight', 'Mouse3', 'Pad4', 'Touch:dim'] },
  hum: { when: 'body', key: 'KeyQ', more: ['Pad3', 'Touch:hum'] },
  shed: { when: 'body', key: 'KeyX', more: ['Touch:shed'] },
  walk: { when: 'host', more: ['Mouse2'] },
  fire: { when: 'host', more: ['Mouse0', 'Pad7', 'Touch:fire'] },
  use: { when: 'host', key: 'KeyE', more: ['KeyF', 'Mouse1', 'Pad2', 'Touch:use'] },
  all: { when: 'host', key: 'KeyC', more: ['Pad3', 'Pad12', 'Touch:all'] },
  release: { when: 'host', key: 'KeyQ', more: ['Pad1', 'Touch:release'] },
  cycle: { when: 'both', key: 'Tab', more: ['Pad5', 'Touch:cycle'] },
  map: { when: 'both', key: 'KeyM', more: ['Pad8'] },
  pause: { when: 'both', more: ['Escape', 'KeyP', 'Pad9'] },
};
const MOVES = ['up', 'down', 'left', 'right'], MOUSE_BITS = [[1, 'Mouse0'], [2, 'Mouse2'], [4, 'Mouse1'], [8, 'Mouse3'], [16, 'Mouse4']];

export function controlsFor(action, settings) {
  const a = ACTIONS[action], own = settings.keys[action];
  return own ? [own, ...a.more.filter((c) => c !== own)] : a.key ? [a.key, ...a.more] : a.more;
}

// Gives an action a new key. If a neighbour already used it, the two swap.
export function rebind(settings, action, code) {
  const old = controlsFor(action, settings)[0], here = ACTIONS[action].when;
  for (const [name, a] of Object.entries(ACTIONS)) if (a.key && name !== action && (a.when === here || a.when === 'both' || here === 'both') && controlsFor(name, settings)[0] === code) settings.keys[name] = old;
  settings.keys[action] = code;
}

export class Input {
  constructor(canvas, settings = structuredClone(DEFAULTS)) {
    this.canvas = canvas; this.settings = settings; this.device = null; this.pad = new Pad(); this.touch = null; // set by the UI
    this.held = new Set(); this.taps = new Set(); this.stale = new Set(); this.latch = { reach: null, thread: null, dim: null }; this.was = {};
    this.px = innerWidth / 2; this.py = innerHeight / 2; this.mouseMoved = false; this.enabled = true; this.sim = null; this.mode = 'body';
    this.reticle = { x: 3, y: 0 }; this.eating = 0; this.pull = null; this.restT = 0; this.shedT = 0;
    this.onAction = () => {}; this.onNav = () => {}; this.onAny = () => {};
    this.listen(canvas); this.setDevice(matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'mouse');
  }

  listen(canvas) {
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (this.enabled && this.isGameKey(e.code)) e.preventDefault(); return; }
      this.onAny(); this.setDevice('mouse');
      // A direction pressed early, behind the black before a deck, counts as soon as the body is yours.
      if (!this.enabled && !e.metaKey && !e.ctrlKey && MOVES.some((a) => controlsFor(a, this.settings).includes(e.code))) this.held.add(e.code);
      if (!this.enabled || e.metaKey || (e.ctrlKey && !e.code.startsWith('Control'))) return;
      if (this.isGameKey(e.code)) e.preventDefault();
      this.press(e.code);
    });
    addEventListener('keyup', (e) => { this.lift(e.code); if (e.key === 'Meta') this.liftAll(); }); // macOS sends no keyup for keys let go under Cmd
    addEventListener('blur', () => this.liftAll());
    const mouse = (e) => {
      if (e.pointerType === 'touch') return;
      if (e.type === 'pointermove' && Math.hypot(e.clientX - this.px, e.clientY - this.py) < 1 && e.buttons === this.bits) return;
      this.px = e.clientX; this.py = e.clientY; this.mouseMoved = true; this.setDevice('mouse');
      if (e.type === 'pointerdown') { this.onAny(); if (e.target !== canvas) return; this.ctrlClick = e.ctrlKey && e.button === 0; canvas.setPointerCapture?.(e.pointerId); }
      this.syncButtons(e.type === 'pointerdown' || this.bits ? e.buttons : 0);
    };
    canvas.addEventListener('pointerdown', mouse); addEventListener('pointermove', mouse); addEventListener('pointerup', mouse); addEventListener('pointercancel', () => this.syncButtons(0));
    // Right, middle and side buttons belong to the game while the pointer is over it.
    for (const type of ['contextmenu', 'auxclick', 'mousedown', 'mouseup']) canvas.addEventListener(type, (e) => { if (type === 'contextmenu' || e.button > 0) e.preventDefault(); });
    addEventListener('gamepadconnected', () => this.setDevice('pad'));
    addEventListener('gamepaddisconnected', () => { if (this.device === 'pad') { this.setDevice('mouse'); if (this.enabled) this.onAction('pause'); } });
  }

  isGameKey(code) { return code === 'Tab' || code === 'Space' || Object.keys(ACTIONS).some((a) => controlsFor(a, this.settings).includes(code)); }
  setDevice(d) { if (this.device !== d) { this.device = d; document.documentElement.dataset.device = d; } }

  // On a trackpad a click with Ctrl means the right button.
  syncButtons(bits) {
    this.bits = bits;
    for (const [bit, name] of MOUSE_BITS) {
      const on = !!(bits & bit), as = bit === 1 && this.ctrlClick ? 'Mouse2' : name;
      if (on && !this.held.has(as) && this.enabled) this.press(as);
      if (!on) { this.lift(name); if (bit === 1 && this.ctrlClick) { this.lift('Mouse2'); this.ctrlClick = false; } }
    }
  }

  press(id) {
    if (this.held.has(id)) return;
    this.held.add(id); this.taps.add(id);
    const has = (a) => controlsFor(a, this.settings).includes(id);
    if (has('pause')) this.onAction('pause');
    else if (has('map')) this.onAction('map');
    else if (has('cycle') && !this.sim?.humans.some((h) => h.host)) this.onAction('map'); // Tab is the map until you hold a mind
  }
  lift(id) { this.held.delete(id); this.stale.delete(id); }
  liftAll() { this.held.clear(); this.taps.clear(); this.stale.clear(); this.bits = 0; for (const k in this.latch) this.latch[k] = null; this.touch?.reset(); }
  // Whatever is held right now must be let go before it counts again. Used when its meaning changes.
  settle() { this.taps.clear(); for (const id of this.held) this.stale.add(id); }
  setEnabled(on) { if (this.enabled === on) return; this.enabled = on; if (on) this.settle(); else this.liftAll(); }
  is(action) { return controlsFor(action, this.settings).some((id) => (this.held.has(id) && !this.stale.has(id)) || this.taps.has(id)); }
  moving(action) { return controlsFor(action, this.settings).some((id) => this.held.has(id)); }
  // The game has used this input for at least one step, so quick taps may be forgotten.
  consumed() { this.taps.clear(); }

  // Once per frame, also in menus.
  poll(dt) {
    if (this.pad.poll(dt, this.settings.sensitivity)) { this.setDevice('pad'); }
    if (this.pad.edges.length) this.onAny();
    if (!this.enabled) { for (const n of this.pad.nav(dt)) this.onNav(n); return; }
    for (let i = 0; i < 17; i++) { const id = 'Pad' + i; if (this.pad.down.has(i)) { if (this.pad.edges.includes(i)) this.press(id); } else if (this.held.has(id)) this.lift(id); }
    this.pad.navDir = 'none'; this.dt = dt;
  }

  sample(view, sim) {
    const host = sim.control.mode !== 'body', mode = host ? 'host' : 'body';
    if (sim !== this.sim) { this.sim = sim; this.eating = 0; this.pull = null; for (const k in this.latch) this.latch[k] = null; }
    if (mode !== this.mode) { this.mode = mode; this.settle(); for (const k in this.latch) this.latch[k] = null; }
    const out = { mx: 0, my: 0, ax: sim.creature.x, ay: sim.creature.y, grab: false, thread: false, surge: false, dim: false, hum: false, use: false, fire: false, shed: false, cycle: false, all: false, release: false };
    this.move(out); this.aim(out, view, sim, host);
    if (host) this.asHost(out, sim, view); else this.asBody(out, sim);
    out.cycle = this.is('cycle') && sim.humans.some((h) => h.host);
    this.touch?.sample(out, view, sim, host);
    return out;
  }

  move(out) {
    out.mx = this.moving('right') - this.moving('left'); out.my = this.moving('down') - this.moving('up');
    const s = this.pad.left;
    if (!out.mx && !out.my) { out.mx = s.x; out.my = s.y; }
  }

  aim(out, view, sim, host) {
    const cr = sim.creature, dt = this.dt || 1 / 60;
    if (this.device !== 'pad') { Object.assign(out, axy(view.toWorld(this.px, this.py))); return; }
    // The right stick moves a mark around the body. Let it go while you hold someone and they are drawn in.
    const s = this.pad.right, m = Math.hypot(s.x, s.y), R = host ? 6 : reachOf(sim), rov = host && drivenRov(sim), from = host ? rov || drivenHost(sim) : null;
    this.restT = m > 0.1 ? 0 : this.restT + dt;
    let to = null;
    if (m > 0.1) to = { x: s.x * R, y: s.y * R };
    else if (!host && cr.grab && this.restT > 0.12) to = { x: 0, y: 0 };
    else if (!host && !cr.grab) { const t = nearestTarget(sim, { dir: unit(out.mx, out.my) }); if (t) to = { x: t.x - cr.x, y: t.y - cr.y }; }
    if (host && !to) to = { x: 5 * (from?.face || 1), y: 0 };
    if (to) { const k = 1 - Math.exp(-26 * dt); this.reticle.x += (to.x - this.reticle.x) * k; this.reticle.y += (to.y - this.reticle.y) * k; }
    out.ax = (from ? from.x : cr.x) + this.reticle.x; out.ay = (rov ? rov.y : from ? from.y - from.h * 0.72 : cr.y) + this.reticle.y;
    if (from && !rov) { const hit = assistShot(sim, from, m > 0.1 ? Math.atan2(s.y, s.x) : null, m > 0.1 ? 0.3 : 9); if (hit) Object.assign(out, axy(hit)); }
  }

  asBody(out, sim) {
    const cr = sim.creature, dt = this.dt || 1 / 60;
    if (this.is('flow') && !out.mx && !out.my) {
      const dx = out.ax - cr.x, dy = out.ay - cr.y, d = Math.hypot(dx, dy), s = Math.min(1, Math.max(0, d - 0.35) / 1.7 * this.settings.sensitivity);
      if (s > 0) { out.mx = (dx / d) * s; out.my = (dy / d) * s; }
    }
    out.grab = this.holdOrToggle('reach', !!cr.grab, !!cr.eating);
    out.thread = this.holdOrToggle('thread', !!cr.thread, false);
    out.dim = this.holdOrToggle('dim', cr.energy > 0.05, false);
    out.surge = this.is('surge'); out.hum = this.is('hum');
    this.shedT = this.pad.down.has(1) && !this.stale.has('Pad1') ? this.shedT + dt : 0; // on a pad, hold B: it sits next to A
    out.shed = this.is('shed') || this.shedT > 0.3;
    // Leading the whole crew from the body: leaving a light behind means letting one of them go.
    if (sim.crowd && sim.humans.some((h) => h.host)) { out.release = this.is('shed') || (this.pad.down.has(1) && !this.stale.has('Pad1')); out.shed = false; out.all = this.is('all') && !out.hum; }
    this.eatKey(out, sim, dt);
  }

  // One press: swallow who you hold, or snatch the person beside you, or pull the lever beside you.
  eatKey(out, sim, dt) {
    const cr = sim.creature, now = this.is('eat'), pressed = now && !this.was.eat, holding = cr.grab?.kind === 'human';
    this.was.eat = now;
    if (pressed && !cr.eating) {
      if (!holding && !cr.grab) this.pull = nearestTarget(sim, { max: 3, only: 'human' }) || nearestTarget(sim, { only: 'device' });
      if (holding || this.pull?.kind === 'human') this.eating = 1.5;
      this.pullT = 0.15;
    }
    if (this.pull) { out.ax = this.pull.x; out.ay = this.pull.y; out.grab = true; if ((this.pullT -= dt) <= 0) this.pull = null; }
    else if (this.eating > 0) { this.eating = cr.eating || !holding ? 0 : this.eating - dt; if (holding) { out.grab = true; out.ax = cr.x; out.ay = cr.y; } }
  }

  // With "toggle", one press starts and the next one ends. It also ends by itself when the act is over.
  holdOrToggle(name, active, over) {
    const now = this.is(name), pressed = now && !this.was[name], l = this.latch;
    this.was[name] = now;
    if (this.settings[name] !== 'toggle') return now;
    if (pressed) l[name] = l[name] ? null : { began: false, t: 0 };
    else if (l[name]) { l[name].t += this.dt || 1 / 60; if (active) l[name].began = true; if (over || (!active && (l[name].began || l[name].t > 0.35))) l[name] = null; }
    return !!l[name];
  }

  asHost(out, sim, view) {
    const rov = drivenRov(sim), h = drivenHost(sim), armed = !!h?.weapon || !!rov;
    out.use = this.is('use'); out.all = this.is('all'); out.release = this.is('release'); out.fire = armed && this.is('fire');
    // One hand on the mouse: the right button walks toward the cursor, and so does the left one if there is nothing to fire.
    if (rov || sim.playAs) this.swimTo(out, view, rov || { x: h.x, y: h.y - 1 });
    else if (h && !out.mx && !out.my && (this.is('walk') || (!armed && this.device === 'mouse' && this.is('fire')))) {
      const p = view.toWorld(this.px, this.py), dx = p.x - h.x, dy = p.y - (h.y - 0.9);
      if (Math.abs(dy) > 1.2 && (Math.abs(dx) < 0.8 || h.climbing)) out.my = Math.sign(dy);
      else if (Math.abs(dx) > 0.35) out.mx = Math.sign(dx) * (Math.abs(dx) > 3 ? 1 : 0.5);
    }
  }

  // The robot and the diver move freely, so the button that walks steers them toward the cursor.
  swimTo(out, view, at) {
    if (out.mx || out.my || !(this.is('walk') || (this.sim.playAs && this.device === 'mouse' && this.is('fire')))) return;
    const p = view.toWorld(this.px, this.py), dx = p.x - at.x, dy = p.y - at.y, d = Math.hypot(dx, dy), s = Math.min(1, Math.max(0, d - 0.4) / 1.5);
    if (s > 0) { out.mx = (dx / d) * s; out.my = (dy / d) * s; }
  }

  // A thump in the hands: phone or pad, whichever is in use.
  buzz(strength, ms) {
    if (!this.settings.vibrate) return;
    if (this.device === 'pad') this.pad.rumble(strength, ms);
    else if (this.device === 'touch') { try { navigator.vibrate?.(Math.round(ms * (0.3 + strength * 0.5))); } catch { /* not allowed yet */ } }
  }
}

const axy = (p) => ({ ax: p.x, ay: p.y });
const unit = (x, y) => { const m = Math.hypot(x, y); return m > 0.2 ? { x: x / m, y: y / m } : null; };
