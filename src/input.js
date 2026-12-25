// Placeholder: mouse and keyboard only. The UI role replaces this file.
export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.px = 0; this.py = 0; this.buttons = 0; this.device = 'mouse';
    addEventListener('keydown', (e) => this.keys.add(e.code)); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => { this.px = e.clientX; this.py = e.clientY; });
    canvas.addEventListener('pointerdown', (e) => { this.buttons = e.buttons; }); addEventListener('pointerup', (e) => { this.buttons = e.buttons; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  sample(view, sim) {
    const k = (...c) => c.some((x) => this.keys.has(x)), a = view.toWorld(this.px, this.py), cr = sim.creature, host = sim.control.mode !== 'body';
    let mx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), my = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    if (!host && this.buttons & 1) { const dx = a.x - cr.x, dy = a.y - cr.y, d = Math.hypot(dx, dy); if (d > 0.4) { const s = Math.min(1, d / 2); mx = (dx / d) * s; my = (dy / d) * s; } }
    return { mx, my, ax: a.x, ay: a.y, grab: !!(this.buttons & 2), fire: host && !!(this.buttons & 1), thread: k('KeyE') && !host, use: k('KeyE') && host, surge: k('Space'), dim: k('ShiftLeft', 'ShiftRight'), hum: k('KeyQ') && !host, release: k('KeyQ') && host, shed: k('KeyX'), cycle: k('Tab'), all: k('KeyC') };
  }
}
