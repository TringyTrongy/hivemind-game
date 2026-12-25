import { TILE, BACK } from '../config.js';
import { el } from './dom.js';
import { goalOf } from './hud.js';
import { CARDS } from './words.js';
import { labels } from '../story/story.js';

const TAU = Math.PI * 2;

// The ship on top, and under it a clean plan of the parts of this deck the body has felt.
export function drawPlan(canvas, sim, t) {
  const g = canvas.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const { w, h } = sim.grid, seen = (c, r) => c >= 0 && r >= 0 && c < w && r < h && sim.map[r * w + c] === 1, wall = (c, r) => sim.grid.solid(c, r), box = bounds(sim, seen);
  const s = Math.min(W / (box.x1 - box.x0), H / (box.y1 - box.y0), 26), X = (x) => (x - (box.x0 + box.x1) / 2) * s + W / 2, Y = (y) => (y - (box.y0 + box.y1) / 2) * s + H / 2, px = (v) => Math.round(v * dpr) / dpr; // whole pixels, or the cells show as a grid
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  // Rooms: soft fill, water darker, ducts dotted.
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (!seen(c, r) || wall(c, r)) continue;
    const duct = sim.grid.backAt(c, r) === BACK.DUCT, wet = sim.waterAt(c + 0.5, r + 0.6);
    g.fillStyle = sim.grid.at(c, r) === TILE.NARROW ? 'rgba(170,155,255,.4)' : wet ? 'rgba(60,140,190,.34)' : duct ? 'rgba(143,233,255,.2)' : 'rgba(222,212,182,.13)';
    g.fillRect(px(X(c)), px(Y(r)), px(X(c + 1)) - px(X(c)), px(Y(r + 1)) - px(Y(r)));
  }
  // The outline where a seen room meets a wall; open edges into the unknown are left dashed.
  const solid = new Path2D(), open = new Path2D();
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (!seen(c, r) || wall(c, r)) continue;
    for (const [dc, dr, x0, y0, x1, y1] of [[1, 0, 1, 0, 1, 1], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [0, -1, 0, 0, 1, 0]]) {
      const path = wall(c + dc, r + dr) ? solid : seen(c + dc, r + dr) ? null : open;
      if (path) { path.moveTo(X(c + x0), Y(r + y0)); path.lineTo(X(c + x1), Y(r + y1)); }
    }
    const tile = sim.grid.at(c, r);
    if (tile === TILE.PLATFORM || tile === TILE.LADDER_TOP) { solid.moveTo(X(c), Y(r)); solid.lineTo(X(c + 1), Y(r)); }
  }
  g.lineWidth = Math.max(1, Math.min(1.8, s * 0.13)); g.strokeStyle = 'rgba(222,212,182,.85)'; g.stroke(solid);
  g.setLineDash([2, 4]); g.strokeStyle = `rgba(143,233,255,${0.45 + 0.3 * Math.sin(t * 3)})`; g.stroke(open); g.setLineDash([]);
  const near = (o) => seen(Math.floor(o.x), Math.floor(o.y)) || seen(Math.floor(o.x) - 1, Math.floor(o.y)) || seen(Math.floor(o.x) + 1, Math.floor(o.y)) || seen(Math.floor(o.x), Math.floor(o.y) - 1) || seen(Math.floor(o.x), Math.floor(o.y) + 1);
  for (const d of sim.doors) {
    if (d.broken || !near(d)) continue;
    g.fillStyle = d.kind === 'clear' ? CARDS[d.color] || '#fff' : d.kind === 'heavy' || d.kind === 'bulk' ? '#a08f6a' : 'rgba(222,212,182,.75)';
    const dw = d.vertical ? Math.max(3, Math.min(5, d.w * s)) : d.w * s, dh = d.vertical ? d.h * s : Math.max(3, Math.min(5, d.h * s));
    g.globalAlpha = d.open > 0.6 ? 0.35 : 1; g.fillRect(X(d.x) - dw / 2, Y(d.y) - dh / 2, dw, dh); g.globalAlpha = 1;
  }
  const dot = (x, y, r, color, ring) => { g.beginPath(); g.arc(X(x), Y(y), r, 0, TAU); if (ring) { g.strokeStyle = color; g.lineWidth = 1.5; g.stroke(); } else { g.fillStyle = color; g.fill(); } };
  for (const n of sim.nests) if (near(n)) { dot(n.x, n.y, 4.5, n.on ? '#8fe9ff' : 'rgba(143,233,255,.6)', !n.on); if (n.on) dot(n.x, n.y, 8, 'rgba(143,233,255,.5)', true); }
  for (const p of sim.pickups) if (p.kind !== 'wisp' && near(p)) dot(p.x, p.y, 3, p.kind === 'egg' ? '#aa9bff' : '#f0e2ae');
  for (const z of sim.zones) if (z.type === 'exit' && near(z)) { g.strokeStyle = '#8fe9ff'; g.lineWidth = 1.5; const x = X(z.x), y = Y(z.y); g.beginPath(); g.moveTo(x - 6, y - 4); g.lineTo(x, y + 4); g.lineTo(x + 6, y - 4); g.moveTo(x - 6, y - 9); g.lineTo(x, y - 1); g.lineTo(x + 6, y - 9); g.stroke(); }
  for (const m of sim.humans) if (m.host) dot(m.x, m.y - 1, 3.5, '#c9beff');
  const goal = goalOf(sim);
  if (goal) { const q = (t * 0.7) % 1; dot(goal.x, goal.y, 4 + q * 12, `rgba(143,233,255,${(1 - q) * 0.8})`, true); }
  const cr = sim.creature, glow = g.createRadialGradient(X(cr.x), Y(cr.y), 0, X(cr.x), Y(cr.y), 16);
  glow.addColorStop(0, 'rgba(200,245,255,.9)'); glow.addColorStop(0.3, 'rgba(143,233,255,.5)'); glow.addColorStop(1, 'rgba(143,233,255,0)');
  g.fillStyle = glow; g.fillRect(X(cr.x) - 16, Y(cr.y) - 16, 32, 32);
}

function bounds(sim, seen) {
  const { w, h } = sim.grid, b = { x0: w, y0: h, x1: 0, y1: 0 };
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (seen(c, r)) { b.x0 = Math.min(b.x0, c); b.x1 = Math.max(b.x1, c + 1); b.y0 = Math.min(b.y0, r); b.y1 = Math.max(b.y1, r + 1); }
  return b.x1 > b.x0 ? { x0: b.x0 - 1.5, y0: b.y0 - 1.5, x1: b.x1 + 1.5, y1: b.y1 + 1.5 } : { x0: 0, y0: 0, x1: w, y1: h };
}

export function mapLegend(sim) {
  const item = (cls, name, color) => el('li', el('i.' + cls, { style: color ? { background: color } : {} }), name), cards = [...new Set(sim.doors.filter((d) => d.kind === 'clear' && !d.broken).map((d) => d.color))];
  return el('ul.legend', item('k-us', 'us'), sim.hosts().length ? item('k-mind', 'minds') : null, sim.nests.length ? item('k-nest', 'nest') : null, item('k-goal', 'wanted'), item('k-open', 'not felt yet'), cards.map((c) => item('k-door', (labels('map.door.' + c) || c + ' door').toLowerCase(), CARDS[c])));
}
