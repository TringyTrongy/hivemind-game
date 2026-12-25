import * as THREE from '../../vendor/three.module.min.js';

const SIZE = 2048, FONT = '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Impact, Arial, sans-serif', LOOPS = /[ABDOPQR04689&]/;

// One sheet per level with everything printed or drawn flat: stencils, posters, dials, papers. Drawn with canvas at load.
export class PrintSheet {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = SIZE; this.canvas.height = SIZE / 2; this.g = this.canvas.getContext('2d');
    this.x = 4; this.y = 4; this.row = 0; this.map = new Map();
  }
  // Reserves w x h pixels, lets `draw(g, w, h)` fill them and returns { uv, k: width / height }.
  art(key, w, h, draw) {
    if (this.map.has(key)) return this.map.get(key);
    if (this.x + w + 4 > SIZE) { this.x = 4; this.y += this.row + 6; this.row = 0; }
    if (this.y + h + 4 > this.canvas.height) return { uv: [0, 0, 0, 0], k: w / h };
    const { g } = this; g.save(); g.translate(this.x, this.y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
    const H = this.canvas.height, r = { uv: [this.x / SIZE, 1 - this.y / H, (this.x + w) / SIZE, 1 - (this.y + h) / H], k: w / h };
    this.x += w + 6; this.row = Math.max(this.row, h); this.map.set(key, r);
    return r;
  }
  text(str, color = '#fff', px = 64) {
    const s = String(str).toUpperCase(), g = this.g; g.font = `bold ${px}px ${FONT}`;
    const gap = px * 0.06, widths = [...s].map((c) => g.measureText(c).width), w = Math.ceil(widths.reduce((a, b) => a + b + gap, gap * 2));
    return this.art('t' + s + color + px, Math.min(w, SIZE - 10), Math.ceil(px * 0.86), (q, W, h) => {
      q.font = `bold ${px}px ${FONT}`; q.textBaseline = 'alphabetic'; q.fillStyle = color; let x = gap;
      [...s].forEach((c, i) => { q.fillText(c, x, h * 0.9); if (px > 40 && LOOPS.test(c)) q.clearRect(x + widths[i] * 0.5 - px * 0.022, 0, px * 0.045, h); x += widths[i] + gap; });
    });
  }
  texture() {
    const t = new THREE.CanvasTexture(this.canvas); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace;
    return t;
  }
}

const fill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const lines = (g, c, lw, segs) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); for (const [a, b, d, e] of segs) { g.moveTo(a, b); g.lineTo(d, e); } g.stroke(); };
const say = (g, s, x, y, px, c, align = 'center', max) => { g.font = `bold ${px}px ${FONT}`; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
const rnd = (seed) => { let s = seed * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };

const POSTERS = [
  (g, w, h) => { fill(g, '#d8c9a0', 0, 0, w, h); fill(g, '#7c1f18', 0, 0, w, h * 0.62); g.fillStyle = '#e8d9b0'; g.beginPath(); g.arc(w / 2, h * 0.34, w * 0.27, 0, 7); g.fill(); g.fillStyle = '#7c1f18'; g.beginPath(); g.moveTo(w * 0.5, h * 0.17); g.lineTo(w * 0.62, h * 0.46); g.lineTo(w * 0.38, h * 0.46); g.fill(); say(g, 'LOOSE LINES', w / 2, h * 0.71, w * 0.14, '#3a201a', 'center', w * 0.9); say(g, 'TAKE FINGERS', w / 2, h * 0.84, w * 0.12, '#3a201a', 'center', w * 0.9); },
  (g, w, h) => { fill(g, '#1f4a58', 0, 0, w, h); g.fillStyle = '#e6c46a'; g.beginPath(); g.arc(w * 0.5, h * 0.44, w * 0.2, Math.PI, 0); g.fill(); for (let i = 0; i < 5; i++) fill(g, i % 2 ? '#2f6a78' : '#17394a', 0, h * (0.44 + i * 0.06), w, h * 0.06); say(g, 'PALMA', w / 2, h * 0.15, w * 0.24, '#f0e4c0'); say(g, 'WINTER SUN', w / 2, h * 0.88, w * 0.12, '#f0e4c0'); },
  (g, w, h) => { fill(g, '#c9b27a', 0, 0, w, h); g.strokeStyle = '#2b2a26'; g.lineWidth = w * 0.02; g.strokeRect(w * 0.06, h * 0.04, w * 0.88, h * 0.92); say(g, 'WASH', w / 2, h * 0.2, w * 0.26, '#2b2a26'); say(g, 'YOUR', w / 2, h * 0.36, w * 0.26, '#2b2a26'); say(g, 'HANDS', w / 2, h * 0.52, w * 0.26, '#8a2a1c'); for (let i = 0; i < 4; i++) fill(g, '#5a5442', w * 0.18, h * (0.66 + i * 0.06), w * (0.64 - 0.1 * (i % 2)), h * 0.018); },
  (g, w, h) => { fill(g, '#101820', 0, 0, w, h); const r = rnd(5); for (let i = 0; i < 60; i++) fill(g, '#9fb8c8', r() * w, r() * h * 0.6, 2, 2); g.fillStyle = '#c8d4d8'; g.beginPath(); g.ellipse(w * 0.5, h * 0.62, w * 0.36, h * 0.07, 0, 0, 7); g.fill(); fill(g, '#c8d4d8', w * 0.42, h * 0.46, w * 0.12, h * 0.14); say(g, 'THE LONG', w / 2, h * 0.78, w * 0.17, '#d6b25a'); say(g, 'WATCH', w / 2, h * 0.9, w * 0.2, '#d6b25a'); },
  (g, w, h) => { fill(g, '#e2ddcf', 0, 0, w, h); say(g, 'FIRE', w / 2, h * 0.13, w * 0.26, '#9a1d12'); for (let i = 0; i < 4; i++) { fill(g, '#9a1d12', w * 0.1, h * (0.27 + i * 0.17), w * 0.22, h * 0.12); for (let j = 0; j < 3; j++) fill(g, '#57534a', w * 0.38, h * (0.28 + i * 0.17 + j * 0.035), w * (0.5 - 0.12 * j), h * 0.014); } },
  (g, w, h) => { fill(g, '#5a2f4a', 0, 0, w, h); g.fillStyle = '#e8b48a'; g.beginPath(); g.ellipse(w * 0.5, h * 0.42, w * 0.17, h * 0.15, 0, 0, 7); g.fill(); g.fillStyle = '#20101c'; g.beginPath(); g.ellipse(w * 0.5, h * 0.33, w * 0.24, h * 0.12, 0, 0, 7); g.fill(); fill(g, '#c8513a', w * 0.24, h * 0.56, w * 0.52, h * 0.2); say(g, 'DINA', w / 2, h * 0.87, w * 0.24, '#f3d9a4'); },
];

// Flat pictures by name. Each entry: [pixel width, pixel height, draw].
export const ART = {
  ...Object.fromEntries(POSTERS.map((draw, i) => ['poster' + i, [150, 210, draw]])),
  dial: [128, 128, (g, w) => { const r = w / 2; g.fillStyle = '#e9e4d2'; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill(); for (let i = 0; i <= 10; i++) { const a = 2.36 + i * 0.471, k = i % 5 ? 0.8 : 0.7; lines(g, '#1a1a18', 3, [[r + Math.cos(a) * r * k, r + Math.sin(a) * r * k, r + Math.cos(a) * r * 0.92, r + Math.sin(a) * r * 0.92]]); } g.strokeStyle = '#a3231a'; g.lineWidth = 7; g.beginPath(); g.arc(r, r, r * 0.84, 6.0, 7.07); g.stroke(); say(g, 'BAR', r, r * 1.5, 18, '#333'); }],
  clock: [160, 160, (g, w) => { const r = w / 2; g.fillStyle = '#e8e2cc'; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { const a = i * 0.5236; lines(g, '#1c1a17', i % 3 ? 4 : 8, [[r + Math.cos(a) * r * 0.78, r + Math.sin(a) * r * 0.78, r + Math.cos(a) * r * 0.93, r + Math.sin(a) * r * 0.93]]); } }],
  photo: [96, 72, (g, w, h) => { fill(g, '#e0d8c2', 0, 0, w, h); fill(g, '#8aa0a0', 6, 6, w - 12, h - 12); fill(g, '#5d6a52', 6, h * 0.6, w - 12, h * 0.32); for (const [x, c] of [[0.35, '#7a3b30'], [0.55, '#2f3f5a']]) { fill(g, c, w * x, h * 0.45, w * 0.12, h * 0.4); g.fillStyle = '#c99c7a'; g.beginPath(); g.arc(w * (x + 0.06), h * 0.38, w * 0.055, 0, 7); g.fill(); } }],
  photo2: [72, 96, (g, w, h) => { fill(g, '#d8ceb4', 0, 0, w, h); fill(g, '#3d3428', 6, 6, w - 12, h - 26); g.fillStyle = '#b78d6c'; g.beginPath(); g.ellipse(w / 2, h * 0.36, w * 0.17, h * 0.15, 0, 0, 7); g.fill(); fill(g, '#6b2d2a', w * 0.24, h * 0.52, w * 0.52, h * 0.2); }],
  calendar: [120, 160, (g, w, h) => { fill(g, '#e6e0cf', 0, 0, w, h); fill(g, '#2d5c6e', 0, 0, w, h * 0.42); g.fillStyle = '#d9e4e4'; g.beginPath(); g.moveTo(w * 0.3, h * 0.36); g.lineTo(w * 0.5, h * 0.08); g.lineTo(w * 0.72, h * 0.36); g.fill(); for (let i = 0; i < 35; i++) { const x = 8 + (i % 7) * 15.4, y = h * 0.5 + Math.floor(i / 7) * 15; say(g, String(i + 1), x + 5, y, 9, '#444'); if (i < 23) lines(g, '#a3231a', 2, [[x, y - 5, x + 11, y + 5]]); } }],
  chart: [420, 260, (g, w, h) => { fill(g, '#cfc39c', 0, 0, w, h); const r = rnd(9); for (let k = 0; k < 9; k++) { g.strokeStyle = k < 3 ? '#8a7748' : '#6d8a92'; g.lineWidth = 1.5; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.15) { const q = 26 + k * 19 + 10 * Math.sin(a * 3 + k * 0.4) + 7 * Math.sin(a * 5 + 1), x = w * 0.6 + Math.cos(a) * q * 1.5, y = h * 0.5 + Math.sin(a) * q; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } for (let i = 1; i < 8; i++) lines(g, 'rgba(60,50,30,0.35)', 1, [[(w * i) / 8, 0, (w * i) / 8, h], [0, (h * i) / 5, w, (h * i) / 5]]); for (let i = 0; i < 40; i++) say(g, String(20 + Math.floor(r() * 900)), r() * w, r() * h, 9, '#54502f'); lines(g, '#a3231a', 3, [[w * 0.1, h * 0.85, w * 0.35, h * 0.6], [w * 0.35, h * 0.6, w * 0.6, h * 0.5]]); g.strokeStyle = '#a3231a'; g.beginPath(); g.arc(w * 0.6, h * 0.5, 10, 0, 7); g.stroke(); }],
  whiteboard: [260, 150, (g, w, h) => { fill(g, '#dfe5e2', 0, 0, w, h); const r = rnd(3); for (let i = 0; i < 6; i++) lines(g, i % 3 ? '#27406a' : '#9a2a20', 3, Array.from({ length: 5 }, (_, j) => [14 + j * 20, 20 + i * 18 + r() * 4, 14 + j * 20 + 14 * r() + 3, 20 + i * 18 + r() * 5])); g.strokeStyle = '#27406a'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 70; i++) g.lineTo(w * 0.72 + Math.cos(i * 0.4) * (8 + i * 0.5) * 0.9, h * 0.48 + Math.sin(i * 0.4) * (6 + i * 0.5)); g.stroke(); say(g, '3 -> 4 -> ?', w * 0.72, h * 0.9, 20, '#9a2a20'); }],
  cork: [220, 140, (g, w, h) => { fill(g, '#7a5530', 0, 0, w, h); const r = rnd(8), c = ['#e4dec8', '#d9c46a', '#c4d2d6', '#d99a86']; for (let i = 0; i < 13; i++) { const x = r() * (w - 46), y = r() * (h - 44), a = 26 + r() * 20, b = 24 + r() * 24; g.save(); g.translate(x + a / 2, y + b / 2); g.rotate((r() - 0.5) * 0.3); fill(g, c[i % 4], -a / 2, -b / 2, a, b); for (let j = 0; j < 4; j++) fill(g, '#6b675c', -a * 0.36, -b * 0.3 + j * 5, a * (0.4 + r() * 0.3), 1.5); g.restore(); } }],
  stripes: [256, 32, (g, w, h) => { fill(g, '#e0a81c', 0, 0, w, h); g.fillStyle = '#17150f'; for (let x = -32; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 48, 0); g.lineTo(x + 32, 0); g.fill(); } }],
  arrow: [128, 64, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(4, h * 0.34); g.lineTo(w * 0.6, h * 0.34); g.lineTo(w * 0.6, 4); g.lineTo(w - 4, h / 2); g.lineTo(w * 0.6, h - 4); g.lineTo(w * 0.6, h * 0.66); g.lineTo(4, h * 0.66); g.fill(); }],
  cross: [96, 96, (g, w, h) => { fill(g, '#dfe2da', 0, 0, w, h); fill(g, '#1f7a4c', w * 0.38, h * 0.14, w * 0.24, h * 0.72); fill(g, '#1f7a4c', w * 0.14, h * 0.38, w * 0.72, h * 0.24); }],
  tally: [220, 90, (g, w, h) => { const r = rnd(4); for (let k = 0; k < 9; k++) { const x = 8 + (k % 5) * 42, y = 6 + Math.floor(k / 5) * 44; lines(g, '#d8d4c4', 3.5, [0, 1, 2, 3].map((i) => [x + i * 7 + r() * 2, y, x + i * 7 + r() * 3, y + 34]).concat(k < 8 ? [[x - 4, y + 28, x + 27, y + 6]] : [])); } }],
  scratches: [200, 200, (g, w, h) => { for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const x = 20 + k * 44 + i * 11, y = 14 + k * 26 + Math.abs(i - 2) * 9; g.strokeStyle = '#c9ced0'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 8, y + 50, x + 14, y + 110 - i * 5); g.stroke(); } }],
  stain: [200, 240, (g, w, h) => { const r = rnd(6); for (let i = 0; i < 46; i++) { const x = w * (0.2 + r() * 0.6), len = h * (0.2 + r() * 0.7), t = 2 + r() * 9, q = g.createLinearGradient(0, 0, 0, len); q.addColorStop(0, 'rgba(70,32,14,0.75)'); q.addColorStop(1, 'rgba(70,32,14,0)'); fill(g, q, x, 0, t, len); } }],
  flag: [180, 110, (g, w, h) => { fill(g, '#1f3d5c', 0, 0, w, h); fill(g, '#d8d0b8', 0, h * 0.38, w, h * 0.24); g.fillStyle = '#b8862c'; g.beginPath(); g.arc(w * 0.3, h * 0.5, h * 0.24, 0, 7); g.fill(); }],
  label: [90, 60, (g, w, h) => { fill(g, '#d9cfb0', 0, 0, w, h); fill(g, '#8a2a1c', 0, 0, w, 14); for (let i = 0; i < 4; i++) fill(g, '#555', 8, 22 + i * 9, w * (0.5 + 0.1 * (i % 3)), 3); }],
};
export const picture = (sheet, name) => { const a = ART[name]; return sheet.art(name, a[0], a[1], a[2]); };
export const POSTER_COUNT = POSTERS.length;
