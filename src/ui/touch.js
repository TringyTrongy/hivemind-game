import { el, put } from './dom.js';
import { pickTarget } from '../sim/reach.js';
import { nearestTarget, assistShot, reachOf, drivenHost } from './aim.js';
import { ICONS } from './glyphs.js';

const STICK = 54, LIFT = 46; // pixels: stick radius, and how far above the finger the tip sits so that you can see it
// Buttons sit on an arc around the resting thumb: [name, label, degrees, radius]. Same place every time.
const BODY = [['thread', 'thread', 40, 62], ['surge', 'surge', 78, 142], ['dim', 'dim', 45, 158], ['hum', 'hum', 12, 142], ['shed', 'shed', 90, 222], ['minds', 'minds', 64, 226, 'cycle']];
const HOST = [['use', 'use', 40, 62], ['fire', 'fire', 78, 142], ['release', 'let go', 8, 150], ['cycle', 'next', 46, 160], ['all', 'together', 28, 222]];

// Thumbs: the left one moves, the right one takes hold of things, buttons for the rest.
export class Touch {
  constructor(canvas, layer, input) {
    this.input = input; input.touch = this;
    this.stick = null; this.finger = null; this.fling = null; this.drag = {}; this.buttons = {};
    this.base = el('div.stick', el('div.nub')); this.tip = el('div.fingertip');
    layer.append(this.base, this.tip, this.makeButtons(BODY, 'body'), this.makeButtons(HOST, 'host'));
    const on = (type, fn) => (type === 'pointerdown' ? canvas : window).addEventListener(type, (e) => { if (e.pointerType === 'touch') fn.call(this, e); });
    on('pointerdown', this.start); on('pointermove', this.moved); on('pointerup', this.end); on('pointercancel', this.end);
    // The browser's own gestures would steal the second finger.
    for (const type of ['touchstart', 'touchmove']) canvas.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    for (const type of ['gesturestart', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault());
  }

  makeButtons(list, cls) {
    return el('div.arc.for-' + cls, list.map(([name, label, deg, r, action = name]) => {
      const a = (deg * Math.PI) / 180, id = 'Touch:' + action;
      const b = el('button.tb', { 'data-name': name, 'aria-label': label, tabindex: '-1', html: ICONS[name] + `<i>${label}</i>`, style: { right: `calc(${Math.round(Math.cos(a) * r)}px * var(--thumb) + 18px)`, bottom: `calc(${Math.round(Math.sin(a) * r)}px * var(--thumb) + 14px)` } });
      const up = (e) => {
        const d = this.drag[name];
        if (!d || (e && e.pointerId !== d.id)) return;
        delete this.drag[name]; b.classList.remove('down');
        // A short tap on Dim leaves it on: that thumb has other things to do.
        if (name === 'dim' && !d.wasOn && performance.now() - d.t0 < 260) { b.classList.add('on'); return; }
        b.classList.remove('on'); this.input.lift(id);
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); this.input.setDevice('touch'); this.input.onAny();
        if (this.drag[name]) return;
        try { b.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in tests */ }
        this.drag[name] = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t0: performance.now(), wasOn: b.classList.contains('on') };
        b.classList.add('down'); this.input.press(id); this.input.buzz(0.2, 12);
      });
      b.addEventListener('pointermove', (e) => { const d = this.drag[name]; if (d && d.id === e.pointerId) { d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; } });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, up);
      this.buttons[name] = b;
      return b;
    }));
  }

  reset() { this.stick = null; this.finger = null; this.fling = null; this.drag = {}; for (const b of Object.values(this.buttons)) b.classList.remove('down', 'on'); }

  // ---- fingers on the picture ----
  start(e) {
    e.preventDefault();
    this.input.setDevice('touch'); this.input.onAny();
    if (!this.input.enabled) return;
    const left = e.clientX < innerWidth * (innerWidth > innerHeight ? 0.42 : 0.5);
    if (left && !this.stick) this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    else if (!this.finger) this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: 0, moved: false, lift: 0, shift: null, path: [[performance.now(), e.clientX, e.clientY]] };
  }
  moved(e) {
    const s = this.stick, f = this.finger;
    if (s && s.id === e.pointerId) {
      s.x = e.clientX; s.y = e.clientY;
      const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy); // the base follows a thumb that wanders off
      if (d > STICK * 1.25) { const k = 1 - (STICK * 1.25) / d; s.ox += dx * k; s.oy += dy * k; }
    } else if (f && f.id === e.pointerId) {
      f.x = e.clientX; f.y = e.clientY;
      if (Math.hypot(f.x - f.sx, f.y - f.sy) > 14) f.moved = true;
      f.path.push([performance.now(), f.x, f.y]); if (f.path.length > 12) f.path.shift();
    }
  }
  end(e) {
    if (this.stick?.id === e.pointerId) this.stick = null;
    if (this.finger?.id !== e.pointerId) return;
    const f = this.finger, now = performance.now(), from = f.path.find((p) => now - p[0] < 110) || f.path[f.path.length - 1], dt = Math.max(16, now - from[0]) / 1000;
    const vx = (f.x - from[1]) / dt, vy = (f.y - from[2]) / dt, v = Math.hypot(vx, vy);
    // A flick is quicker than the arm: let the arm finish the swing before it opens.
    if (v > 450 && f.moved) this.fling = { dx: vx / v, dy: vy / v, t: 0.13 };
    this.finger = null;
  }

  // ---- into the input struct ----
  sample(out, view, sim, host) {
    const input = this.input, s = this.stick, dt = input.dt || 1 / 60, cr = sim.creature;
    if (s) {
      const dx = (s.x - s.ox) / STICK, dy = (s.y - s.oy) / STICK, d = Math.hypot(dx, dy), k = d < 0.14 ? 0 : Math.min(1, ((d - 0.14) / 0.72) * input.settings.sensitivity) / d;
      out.mx = dx * k; out.my = dy * k;
    }
    if (input.device !== 'touch') return;
    out.ax = cr.x + out.mx * 4; out.ay = cr.y + out.my * 4;
    if (host) this.pointHost(out, view, sim); else { this.reach(out, view, sim, dt); this.threadAim(out, view, sim); }
    if (this.buttons.dim.classList.contains('on') && (host || cr.energy < 0.05)) { this.buttons.dim.classList.remove('on'); input.lift('Touch:dim'); }
  }

  reach(out, view, sim, dt) {
    const f = this.finger, cr = sim.creature, holding = cr.grab && (cr.grab.kind === 'human' || cr.grab.kind === 'prop');
    if (this.fling) {
      const w = this.fling, R = reachOf(sim) * 1.3;
      if (!holding || (w.t -= dt) <= 0) this.fling = null;
      else { out.grab = true; out.ax = cr.x + w.dx * R; out.ay = cr.y + w.dy * R; }
      return;
    }
    if (!f) return;
    f.t += dt;
    if (f.moved) f.lift += (LIFT - f.lift) * Math.min(1, dt * 9);
    const p = view.toWorld(f.x, f.y - f.lift);
    // Touched nothing in particular? Take the nearest thing, and from then on drag it by the same amount.
    if (!f.shift) { const t = pickTarget(sim, p.x, p.y) ? null : nearestTarget(sim); f.shift = t && t.kind !== 'lamp' ? { x: t.x - p.x, y: t.y - p.y } : { x: 0, y: 0 }; }
    out.grab = true; out.ax = p.x + f.shift.x; out.ay = p.y + f.shift.y;
    // Press and keep still: they are drawn in.
    if (!f.moved && f.t > 0.32 && cr.grab?.kind === 'human') { out.ax = cr.x; out.ay = cr.y; }
  }

  threadAim(out, view, sim) {
    const d = this.drag.thread, th = sim.creature.thread;
    if (!d || this.finger) return;
    if (Math.hypot(d.dx, d.dy) > 18 && !th) { const m = Math.hypot(d.dx, d.dy), t = nearestTarget(sim, { forThread: true, dir: { x: d.dx / m, y: d.dy / m } }); if (t) { out.ax = t.x; out.ay = t.y; } return; }
    const t = th ? null : nearestTarget(sim, { forThread: true, dir: Math.hypot(out.mx, out.my) > 0.3 ? { x: out.mx, y: out.my } : null });
    if (t) { out.ax = t.x; out.ay = t.y; }
  }

  // Aim by touching the target, by dragging from the fire button, or not at all: the nearest person is chosen.
  pointHost(out, view, sim) {
    const h = drivenHost(sim), d = this.drag.fire, f = this.finger;
    if (!h) return;
    out.ax = h.x + h.face * 5; out.ay = h.y - h.h * 0.72;
    if (f) { const p = view.toWorld(f.x, f.y); out.ax = p.x; out.ay = p.y; out.fire = !!h.weapon; return; }
    const pulled = d && Math.hypot(d.dx, d.dy) > 16, angle = pulled ? Math.atan2(d.dy, d.dx) : null, hit = assistShot(sim, h, angle, pulled ? 0.25 : 9);
    if (hit) { out.ax = hit.x; out.ay = hit.y; } else if (pulled) { out.ax = h.x + Math.cos(angle) * 6; out.ay = h.y - h.h * 0.72 + Math.sin(angle) * 6; }
  }

  // ---- looks ----
  frame(sim, playing) {
    const on = playing && this.input.device === 'touch', host = sim.control.mode !== 'body', s = this.stick, f = this.finger;
    put(this.base, 'show', on && !!s);
    if (s) { put(this.base, 'transform', `translate(${s.ox}px,${s.oy}px)`); const dx = s.x - s.ox, dy = s.y - s.oy, k = Math.min(1, STICK / (Math.hypot(dx, dy) || 1)); put(this.base.firstChild, 'transform', `translate(${dx * k}px,${dy * k}px)`); }
    put(this.tip, 'show', on && !!f && f.moved); if (f) put(this.tip, 'transform', `translate(${f.x}px,${f.y - f.lift}px)`);
    put(this.buttons.thread.parentNode, 'show', on && !host); const crowd = !!sim.crowd; put(this.buttons.use.parentNode, 'show', on && host);
    if (!on || sim.tick % 6) return;
    const cr = sim.creature, has = (n) => sim.has(n), can = (name, owned, usable) => { put(this.buttons[name], 'show', owned); put(this.buttons[name], '.off', !usable); };
    if (host) {
      const h = drivenHost(sim), n = sim.hosts().length;
      can('use', true, true); can('fire', !!h?.weapon || !!sim.control.rov, true); can('release', !sim.playAs, true); can('cycle', !sim.playAs, true); can('all', n > 1, true);
    } else {
      const n = sim.humans.reduce((a, h) => a + (h.host ? 1 : 0), 0);
      can('thread', has('thread'), cr.mass > 1 && n < sim.maxThreads() && !!(cr.thread || nearestTarget(sim, { forThread: true })));
      can('surge', has('surge'), cr.energy >= 0.34); can('dim', has('dim'), cr.energy > 0.05); can('hum', true, cr.hum > 1.2);
      can('shed', crowd ? n > 0 : tightPipeNear(sim), cr.mass > 1); put(this.buttons.shed.lastChild, 'text', crowd ? 'let go' : 'shed'); can('minds', n > 0, true);
    }
  }
}

// A pipe you are too big for: the moment to offer Shed.
export function tightPipeNear(sim) {
  const cr = sim.creature, c0 = Math.floor(cr.x), r0 = Math.floor(cr.y);
  if (cr.mass <= 4) return false;
  for (let r = r0 - 3; r <= r0 + 3; r++) for (let c = c0 - 3; c <= c0 + 3; c++) if (sim.grid.at(c, r) === 5) return true;
  return false;
}
