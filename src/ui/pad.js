// Reads whichever gamepad was touched last (standard layout) and turns menus with it.
const DEAD = 0.18, NAV = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 4: 'prev', 5: 'next', 9: 'start' };

export class Pad {
  constructor() { this.index = -1; this.down = new Set(); this.left = { x: 0, y: 0 }; this.right = { x: 0, y: 0 }; this.navT = 0; this.navDir = null; this.edges = []; this.raw = null; }

  // Returns true when the player did something on a pad this frame.
  poll(dt, sensitivity = 1) {
    this.edges.length = 0;
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
    const busy = pads.find((p) => p.buttons.some((b) => b.pressed || b.value > 0.4) || p.axes.slice(0, 4).some((a) => Math.abs(a) > 0.45));
    if (busy) this.index = busy.index;
    const pad = pads.find((p) => p.index === this.index);
    this.raw = pad || null;
    if (!pad) { this.down.clear(); this.left = this.right = { x: 0, y: 0 }; return false; }
    pad.buttons.forEach((b, i) => {
      const was = this.down.has(i), on = b.pressed || b.value > (was ? 0.25 : 0.4);
      if (on && !was) { this.down.add(i); this.edges.push(i); } else if (!on && was) this.down.delete(i);
    });
    this.left = stick(pad.axes[0], pad.axes[1], 1); this.right = stick(pad.axes[2], pad.axes[3], sensitivity);
    return !!busy;
  }

  // Menu moves: single presses, and the stick or cross repeating while held.
  nav(dt) {
    const out = this.edges.filter((i) => NAV[i] && i < 12).map((i) => NAV[i]);
    const { x, y } = this.left, held = [12, 13, 14, 15].find((i) => this.down.has(i));
    const dir = held ? NAV[held] : Math.hypot(x, y) < 0.5 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
    if (dir !== this.navDir) { this.navDir = dir; this.navT = 0.38; if (dir) out.push(dir); } else if (dir && (this.navT -= dt) <= 0) { this.navT = 0.12; out.push(dir); }
    return out;
  }

  rumble(strength, ms) { this.raw?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.7 })?.catch?.(() => {}); }
}

// Round dead zone and a gentle curve, so that small moves are fine and full tilt is full speed.
function stick(x = 0, y = 0, gain) {
  const m = Math.hypot(x, y);
  if (m < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, Math.pow(Math.min(1, (m - DEAD) / (0.92 - DEAD)), 1.25) * gain);
  return { x: (x / m) * k, y: (y / m) * k };
}
