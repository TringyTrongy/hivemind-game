import { TILE, BACK } from '../config.js';

// Plain 2D drawing of the whole sim state. Ugly on purpose, always correct: use it to check the real renderer.
export class DebugRenderer {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); }
  setLevel() {}
  setQuality() {}
  resize() { this.canvas.width = this.canvas.clientWidth; this.canvas.height = this.canvas.clientHeight; }
  frame(sim, events, dt, view) {
    const g = this.g, s = view.scale, box = (o, y = o.y) => g.fillRect(o.x - o.w / 2, y - o.h / 2, o.w, o.h);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#04070a'; g.fillRect(0, 0, view.w, view.h);
    g.setTransform(s, 0, 0, s, view.w / 2 - view.x * s, view.h / 2 - view.y * s);
    for (let r = 0; r < sim.grid.h; r++) for (let c = 0; c < sim.grid.w; c++) {
      const t = sim.grid.at(c, r), b = sim.grid.backAt(c, r);
      g.fillStyle = t === TILE.SOLID ? '#33424d' : t === TILE.NARROW ? '#27506a' : b === BACK.SKY ? '#070b14' : b === BACK.DUCT ? '#0a1a1c' : b === BACK.GRATING ? '#1b2a22' : '#131c22';
      g.fillRect(c, r, 1.02, 1.02);
      if (t === TILE.PLATFORM || t === TILE.LADDER_TOP) { g.fillStyle = '#8a7a50'; g.fillRect(c, r, 1, 0.15); }
      if (t === TILE.LADDER || t === TILE.LADDER_TOP) { g.fillStyle = '#6d6a5a'; for (let i = 0; i < 4; i++) g.fillRect(c + 0.2, r + i / 4, 0.6, 0.06); }
    }
    for (const l of sim.lamps) { g.globalAlpha = 0.16 * l.level; g.fillStyle = l.taken > 0.5 ? '#40d8ff' : `rgb(${l.color.map((v) => v * 255)})`; g.beginPath(); if (l.cone < 3) { g.moveTo(l.x, l.y); g.arc(l.x, l.y, l.r, l.aim - l.cone, l.aim + l.cone); } else g.arc(l.x, l.y, l.r, 0, 7); g.fill(); g.globalAlpha = 1; g.fillRect(l.x - 0.2, l.y - 0.1, 0.4, 0.2); }
    for (const d of sim.doors) if (!d.broken) { g.fillStyle = { clear: d.color, plank: '#a8743a', grate: '#7a8a8a', glass: '#9fe0e8', heavy: '#a05a3a' }[d.kind] || '#8fa3ad'; g.globalAlpha = 1 - d.open * 0.8; box(d); g.globalAlpha = 1; }
    for (const m of sim.movers) { g.fillStyle = '#b59b3a'; box(m); }
    for (const d of sim.devices) { g.fillStyle = d.state ? '#58e08a' : '#e0c058'; g.fillRect(d.x - 0.25, d.y - 0.25, 0.5, 0.5); }
    for (const z of sim.zones) if (z.type === 'exit') { g.fillStyle = '#58e08a44'; box(z); }
    for (const n of sim.nests) { g.fillStyle = n.on ? '#40d8ff' : '#24505e'; g.beginPath(); g.arc(n.x, n.y, 0.6, 0, 7); g.fill(); }
    for (const z of sim.hazards) if (z.active) { g.fillStyle = z.type === 'flame' ? '#ff7a2055' : '#ffffff33'; const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[z.dir]; g.fillRect(Math.min(z.x - 0.4 * !dx, z.x + dx * z.len), Math.min(z.y - 0.4 * !dy, z.y + dy * z.len), dx ? z.len : 0.8, dy ? z.len : 0.8); }
    for (const p of sim.props) if (!p.broken) { g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.kind === 'fuel' ? '#c0392b' : '#8d7350'; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
    for (const h of sim.humans) if (!h.gone) { g.fillStyle = h.host ? '#40d8ff' : !h.alive ? '#5a4a44' : { guard: '#4b6cb0', officer: '#2c3e8f', burner: '#b0501f', suit: '#c9b458', captain: '#dfe6ea' }[h.kind] || '#f08a30'; const lie = !h.alive || h.stun > 0; if (lie) g.fillRect(h.x - h.h / 2, h.y - 0.45, h.h, 0.45); else { g.fillRect(h.x - h.w / 2, h.y - h.h, h.w, h.h); g.fillStyle = '#fff'; g.fillRect(h.x + h.face * 0.15 - 0.06, h.y - h.h + 0.2, 0.12, 0.12); } }
    for (const w of sim.waters) { g.fillStyle = '#1c5f7a55'; g.fillRect(w.x0, w.level, w.x1 - w.x0, w.y1 - w.level); }
    for (const p of sim.pickups) { g.fillStyle = p.kind === 'memory' ? '#ffd27a' : '#9ff2ff'; g.beginPath(); g.arc(p.x, p.y, 0.16, 0, 7); g.fill(); }
    g.strokeStyle = '#ffe08a'; g.lineWidth = 0.05; for (const q of sim.shots) { g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 0.02, q.y - q.vy * 0.02); g.stroke(); }
    const cr = sim.creature; g.globalAlpha = 1 - cr.dim * 0.7; g.strokeStyle = '#5a7f98'; g.lineWidth = 0.07;
    for (const t of cr.tendrils) { const n = cr.nodes[t.node]; g.beginPath(); g.moveTo(n.x, n.y); g.lineTo(t.x, t.y); g.stroke(); }
    if (cr.grab) { g.lineWidth = 0.18; g.beginPath(); g.moveTo(cr.x, cr.y); g.lineTo(cr.grab.x, cr.grab.y); g.stroke(); }
    if (cr.thread) { const h = sim.byId(cr.thread.id); g.strokeStyle = '#b08aff'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(cr.x, cr.y); g.lineTo(h.x, h.y - 1.5); g.stroke(); }
    g.fillStyle = cr.hurt > 0.3 ? '#a04a5a' : '#2b4254'; for (const n of cr.nodes) { g.beginPath(); g.arc(n.x, n.y, n.r, 0, 7); g.fill(); }
    g.fillStyle = '#7ff0ff'; for (const l of cr.lights) { const n = cr.nodes[l.node]; g.beginPath(); g.arc(n.x, n.y, 0.09, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
}
