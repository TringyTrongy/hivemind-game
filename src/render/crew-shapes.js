// The crew, modelled. X is forward, Y up, Z to the right. Bind pose: standing, arms down.
import { Shape } from './shapes.js';

export const B = { PELVIS: 0, CHEST: 1, HEAD: 2, UAR: 3, LAR: 4, HAR: 5, UAL: 6, LAL: 7, HAL: 8, THR: 9, SHR: 10, FTR: 11, THL: 12, SHL: 13, FTL: 14, TOOL: 15 };
export const SLOT = { PLAIN: 0, SKIN: 1, CLOTH: 2, HAIR: 3, EYE: 4, LAMP: 5, PORT: 6, LED: 7 };
// Variant bits: which hat or hair an instance wears.
export const VAR = { A: 1, B: 2, C: 4, D: 8, BEARD: 16, MOUSTACHE: 32, HANDS: 64, GUN: 128 };

const FRAME = { pelvis: [0, 0.92, 0], chest: [0, 1.04, 0], neck: [0, 1.45, 0], shoulder: [0, 1.39, 0.185], elbow: [0, 1.11, 0.205], wrist: [0, 0.86, 0.215], hip: [0, 0.89, 0.085], knee: [0, 0.48, 0.09], ankle: [0, 0.09, 0.09], tool: [0.1, 1.28, 0.10] };
const BIG = { pelvis: [0, 1.0, 0], chest: [0, 1.12, 0], neck: [0, 1.72, 0], shoulder: [0, 1.62, 0.44], elbow: [0, 1.22, 0.56], wrist: [0, 0.88, 0.58], hip: [0, 0.94, 0.20], knee: [0, 0.52, 0.22], ankle: [0, 0.14, 0.22], tool: [0.3, 1.4, 0.2] };

const RED = [0.55, 0.09, 0.06], BLACK = [0.025, 0.027, 0.03], RUBBER = [0.045, 0.05, 0.052], STEEL = [0.42, 0.44, 0.45], BRASS = [0.62, 0.42, 0.16], WHITE = [0.72, 0.72, 0.68], LEATHER = [0.20, 0.105, 0.05], REFLECT = [0.78, 0.80, 0.72], NAVY = [0.028, 0.042, 0.095], GOLD = [0.75, 0.55, 0.18];

// The parts every body shares, cut to measure.
class Figure extends Shape {
  limbs(fn) { for (const s of [1, -1]) fn(s, s > 0 ? { ua: B.UAR, la: B.LAR, ha: B.HAR, th: B.THR, sh: B.SHR, ft: B.FTR } : { ua: B.UAL, la: B.LAL, ha: B.HAL, th: B.THL, sh: B.SHL, ft: B.FTL }); return this; }
  torso(paint, wide = 1) {
    this.set({ keep: 1, ...paint }); const w = (y) => [B.PELVIS, B.CHEST, Math.max(0, Math.min(1, (y - 0.96) / 0.16))];
    return this.tube([[0, 0.83, 0, 0.115, 0.15], [0, 0.90, 0, 0.14, 0.17], [0, 1.0, 0, 0.138, 0.168], [0.005, 1.1, 0, 0.142, 0.17], [0.012, 1.23, 0, 0.152, 0.19], [0.008, 1.34, 0, 0.14, 0.198], [0, 1.41, 0, 0.105, 0.165], [0, 1.46, 0, 0.068, 0.09]].map(([x, y, z, a, b]) => [x, y, z, a * wide, b * wide, ...w(y)]), { seg: 12 });
  }
  arms(paint, { r = 1, hand = null, bare = false } = {}) {
    return this.limbs((s, b) => {
      this.set({ keep: 1, ...paint }); const z = (v) => v * s;
      const ring = [[0, 1.43, z(0.155), 0.055, 0.05, b.ua, B.CHEST, 0.6], [0, 1.41, z(0.18), 0.074, 0.066, b.ua, B.CHEST, 0.3], [0, 1.32, z(0.195), 0.068, 0.062, b.ua, b.ua, 0], [0, 1.17, z(0.205), 0.058, 0.054, b.ua, b.la, 0.1], [0, 1.11, z(0.206), 0.056, 0.052, b.ua, b.la, 0.5], [0, 1.05, z(0.208), 0.054, 0.05, b.la, b.la, 0], [0, 0.93, z(0.212), 0.049, 0.045, b.la, b.la, 0], [0, 0.875, z(0.214), 0.052, 0.049, b.la, b.la, 0]].map(([x, y, q, a, c, ...k]) => [x, y, q, a * r, c * r, ...k]);
      if (bare) { this.tube(ring.slice(0, 5), { seg: 8 }); this.set({ slot: SLOT.SKIN, color: [1, 1, 1], gloss: 0.35 }); this.tube(ring.slice(4).map((q) => [q[0], q[1], q[2], q[3] * 0.82, q[4] * 0.82, q[5], q[6], q[7]]), { seg: 8 }); } else this.tube(ring, { seg: 8 });
      this.set({ slot: SLOT.SKIN, color: [1, 1, 1], gloss: 0.35, ...(hand || {}), bone: b.ha });
      this.blob([0.012, 0.805, z(0.214)], [0.044, 0.062, 0.026], { seg: 7, rings: 5, square: 0.8 }).blob([0.045, 0.825, z(0.205)], [0.016, 0.036, 0.014], { seg: 5, rings: 4, turn: [0, 0, 0.5] });
      this.blob([0.014, 0.755, z(0.212)], [0.034, 0.040, 0.021], { seg: 6, rings: 4, square: 0.8 });
    });
  }
  legs(paint, { r = 1, boot = RUBBER, tall = 0.36, gloss = 0.7 } = {}) {
    return this.limbs((s, b) => {
      this.set({ keep: 1, ...paint }); const z = (v) => v * s;
      this.tube([[0, 0.95, z(0.07), 0.085, 0.075, b.th, B.PELVIS, 0.7], [0, 0.86, z(0.085), 0.098, 0.086, b.th, B.PELVIS, 0.3], [0, 0.70, z(0.09), 0.086, 0.078, b.th, b.th, 0], [0, 0.55, z(0.09), 0.070, 0.066, b.th, b.sh, 0.12], [0.004, 0.48, z(0.09), 0.068, 0.064, b.th, b.sh, 0.5], [0, 0.41, z(0.09), 0.064, 0.062, b.sh, b.sh, 0], [-0.008, 0.28, z(0.09), 0.066, 0.063, b.sh, b.sh, 0], [0, 0.11, z(0.09), 0.056, 0.056, b.sh, b.sh, 0]].map(([x, y, q, a, c, ...k]) => [x, y, q, a * r, c * r, ...k]), { seg: 8 });
      this.set({ color: boot, gloss, bone: b.sh });
      this.tube([[0, tall, z(0.09), 0.078, 0.074], [-0.004, tall - 0.02, z(0.09), 0.080, 0.076], [-0.006, tall * 0.6, z(0.09), 0.072, 0.068], [0, 0.09, z(0.09), 0.064, 0.062]], { seg: 8 });
      this.set({ color: boot, gloss, bone: b.ft });
      this.blob([0.045, 0.055, z(0.095)], [0.135, 0.058, 0.058], { seg: 9, rings: 6, square: 0.72, cut: (v) => { if (v.x > 0) v.y *= v.y > 0 ? 1 - v.x * 3.2 : 1; } });
      this.set({ color: boot.map((c) => c * 0.55), gloss: 0.2, bone: b.ft }); this.blob([0.045, 0.012, z(0.095)], [0.142, 0.014, 0.064], { seg: 9, rings: 4, square: 0.6 });
    });
  }
  head({ beard = true, hair = true } = {}) {
    this.set({ slot: SLOT.SKIN, color: [1, 1, 1], gloss: 0.38, bone: B.HEAD });
    this.tube([[0, 1.42, 0, 0.055, 0.056, B.CHEST, B.HEAD, 0.3], [0.01, 1.50, 0, 0.052, 0.053, B.HEAD, B.HEAD, 0]], { seg: 8 });
    this.blob([0.012, 1.60, 0], [0.108, 0.128, 0.092], { seg: 12, rings: 9, square: 0.92, cut: (v) => { if (v.y < 0) { v.z *= 1 + v.y * 2.0; v.x *= 1 + v.y * 0.9; v.x += -v.y * 0.13; } } });
    this.blob([0.122, 1.587, 0], [0.022, 0.026, 0.015], { seg: 6, rings: 5 });
    for (const s of [1, -1]) this.blob([-0.004, 1.592, s * 0.092], [0.021, 0.029, 0.011], { seg: 6, rings: 4 });
    this.set({ slot: SLOT.SKIN, color: [0.72, 0.60, 0.58], gloss: 0.3, bone: B.HEAD }).blob([0.113, 1.545, 0], [0.012, 0.008, 0.028], { seg: 6, rings: 4 });
    for (const s of [1, -1]) {
      this.set({ slot: SLOT.EYE, color: [0.03, 0.03, 0.035], gloss: 0.9, bone: B.HEAD }).blob([0.108, 1.614, s * 0.037], [0.011, 0.013, 0.013], { seg: 6, rings: 5 });
      this.set({ slot: SLOT.HAIR, color: [1, 1, 1], gloss: 0.2, bone: B.HEAD }).blob([0.112, 1.640, s * 0.040], [0.010, 0.006, 0.021], { seg: 5, rings: 3 });
    }
    if (hair) {
      const H = (mask) => this.set({ slot: SLOT.HAIR, color: [1, 1, 1], gloss: 0.4, bone: B.HEAD, mask });
      H(VAR.A).blob([-0.012, 1.640, 0], [0.114, 0.106, 0.102], { seg: 11, rings: 7, cut: (v) => { if (v.x > 0.03) v.y = Math.max(v.y, 0.036 + (v.x - 0.03) * 0.3); } });
      H(VAR.B).blob([-0.022, 1.632, 0], [0.114, 0.116, 0.104], { seg: 11, rings: 7, cut: (v) => { if (v.x > 0.02) v.y = Math.max(v.y, 0.040); } }).blob([-0.128, 1.655, 0], [0.052, 0.050, 0.052], { seg: 8, rings: 6 });
      H(VAR.C).blob([-0.030, 1.600, 0], [0.108, 0.150, 0.108], { seg: 11, rings: 8, cut: (v) => { if (v.x > 0.02) v.y = Math.max(v.y, 0.070); } });
      H(VAR.D).blob([-0.030, 1.585, 0], [0.090, 0.050, 0.100], { seg: 11, rings: 5 }); // a bald crown with a fringe round the back
    }
    if (beard) {
      this.set({ slot: SLOT.HAIR, color: [0.95, 0.95, 0.95], gloss: 0.15, bone: B.HEAD, mask: VAR.BEARD }).blob([0.062, 1.522, 0], [0.066, 0.062, 0.068], { seg: 10, rings: 6, cut: (v) => { if (v.y > 0.012) v.x = Math.min(v.x, 0.02); } });
      this.set({ slot: SLOT.HAIR, color: [0.95, 0.95, 0.95], gloss: 0.15, bone: B.HEAD, mask: VAR.MOUSTACHE }).blob([0.120, 1.562, 0], [0.013, 0.011, 0.037], { seg: 7, rings: 4 });
    }
    return this;
  }
  band(y, rx, rz, h, paint) { this.set({ keep: 1, ...paint }); return this.tube([[0.006, y - h, 0, rx, rz], [0.006, y + h, 0, rx, rz]], { seg: 14, capA: false, capB: false }); }
  // Coat tails hang from the hips but follow the legs.
  skirt(y0, y1, r0, r1, paint, wide = 1.15) {
    this.set({ keep: 1, ...paint }); const pts = [], rig = [], f = [], seg = 16, rows = 5;
    for (let i = 0; i <= rows; i++) for (let j = 0; j < seg; j++) {
      const k = i / rows, y = y0 + (y1 - y0) * k, r = r0 + (r1 - r0) * k, a = (j / seg) * Math.PI * 2, fold = 1 + 0.05 * k * Math.cos(a * 6);
      pts.push([Math.cos(a) * r * fold, y, Math.sin(a) * r * wide * fold]); rig.push([B.PELVIS, Math.sin(a) >= 0 ? B.THR : B.THL, Math.min(0.92, k * 1.05) * (0.45 + 0.55 * Math.abs(Math.sin(a)))]);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); f.push([a, b, a + seg], [b, b + seg, a + seg]); }
    const n = pts.length; for (let i = 0; i < n; i++) { const [x, y, z] = pts[i]; pts.push([x * 0.94, y, z * 0.94]); rig.push(rig[i]); } for (const [a, b, c] of f.slice()) f.push([a + n, c + n, b + n]); // a lining, so that it is never see-through from below
    return this.mesh(pts, f, (i) => rig[i]);
  }
  cap(top, peak, { tall = 0.045, wide = 1.12, badge = null } = {}) {
    this.set({ color: peak, gloss: 0.6, bone: B.HEAD, mask: this.capMask || 0 }).tube([[0.002, 1.660, 0, 0.117, 0.104], [0.002, 1.695, 0, 0.119, 0.106]], { seg: 12 });
    this.blob([0.118, 1.655, 0], [0.062, 0.010, 0.078], { seg: 10, rings: 4, turn: [0, 0, -0.28] });
    this.set({ ...top, bone: B.HEAD, mask: this.capMask || 0 }).tube([[0.004, 1.690, 0, 0.117, 0.104], [0.012, 1.690 + tall, 0, 0.126 * wide, 0.116 * wide], [0.006, 1.703 + tall, 0, 0.115 * wide, 0.105 * wide], [0, 1.708 + tall, 0, 0.05, 0.05]], { seg: 12 });
    if (badge) this.set({ color: badge, gloss: 0.8, metal: 0.7, bone: B.HEAD, mask: this.capMask || 0 }).blob([0.124, 1.690, 0], [0.012, 0.020, 0.018], { seg: 6, rings: 4 });
    return this;
  }
}

const cloth = (color, gloss = 0.12, slot = SLOT.CLOTH) => ({ color, gloss, slot, metal: 0, mask: 0, glow: 0 });

function hand() {
  const g = new Figure(), oil = cloth([0.86, 0.29, 0.035], 0.72), dark = cloth([0.62, 0.19, 0.025], 0.72);
  g.legs(dark, { r: 1.14, boot: [0.06, 0.07, 0.06], tall: 0.40 }).torso(oil, 1.1).skirt(0.97, 0.70, 0.158, 0.200, oil).arms(oil, { r: 1.18, hand: { slot: 0, color: [0.10, 0.16, 0.17], gloss: 0.5 } });
  for (const y of [1.13]) g.band(y, 0.162, 0.198, 0.021, { color: REFLECT, gloss: 0.9, slot: 0, bone: B.CHEST });
  g.limbs((s, b) => g.set({ color: REFLECT, gloss: 0.9, bone: b.la }).tube([[0, 0.965, s * 0.211, 0.062, 0.058], [0, 0.93, s * 0.212, 0.062, 0.058]], { seg: 9 }));
  g.set({ ...oil, bone: B.CHEST }).tube([[-0.03, 1.40, 0, 0.115, 0.125], [-0.035, 1.47, 0, 0.115, 0.118], [-0.04, 1.50, 0, 0.098, 0.100]], { seg: 11, capB: false }); // collar of a hood
  g.set({ color: BLACK, gloss: 0.5, bone: B.CHEST }).blob([0.163, 1.2, 0], [0.006, 0.17, 0.009], { seg: 5, rings: 4 });
  g.head();
  g.set({ ...oil, bone: B.HEAD, mask: 256 }).blob([-0.01, 1.665, 0], [0.125, 0.088, 0.112], { seg: 12, rings: 7, cut: (v) => { v.y = Math.max(v.y, -0.012); } }).tube([[-0.015, 1.655, 0, 0.185, 0.150], [0.0, 1.668, 0, 0.128, 0.114]], { seg: 14 }).blob([-0.135, 1.628, 0], [0.085, 0.016, 0.110], { seg: 10, rings: 4, turn: [0, 0, 0.12] }); // sou'wester
  g.set({ ...cloth([0.09, 0.13, 0.17], 0.05), bone: B.HEAD, mask: 512 }).blob([-0.012, 1.672, 0], [0.120, 0.090, 0.108], { seg: 12, rings: 7, cut: (v) => { v.y = Math.max(v.y, -0.030); } }).tube([[-0.01, 1.635, 0, 0.124, 0.111], [-0.01, 1.668, 0, 0.126, 0.113]], { seg: 12 }); // knitted cap
  return g;
}

function cook() {
  const g = new Figure(), white = cloth([0.80, 0.79, 0.74], 0.10), check = { ...cloth([0.16, 0.17, 0.19], 0.05, 0), paint: (p) => ((Math.floor(p[1] * 16) + Math.floor((Math.atan2(p[2] > 0 ? p[2] - 0.09 : p[2] + 0.09, p[0]) + 4) * 2)) % 2 ? [0.42, 0.43, 0.44] : [0.10, 0.11, 0.13]) };
  g.legs(check, { boot: [0.08, 0.075, 0.07], tall: 0.12, gloss: 0.5 }); g.now.paint = null; g.set({}).torso(white, 1.12).skirt(0.97, 0.80, 0.160, 0.175, white).arms(white, { r: 1.08, bare: true });
  g.set({ ...cloth([0.70, 0.71, 0.70], 0.08, 0), bone: B.PELVIS });
  g.mesh(...apron(0.178, 0.17, 1.02, 0.52)).set({ color: [0.45, 0.46, 0.47], gloss: 0.1, bone: B.PELVIS }).tube([[0, 1.005, 0, 0.170, 0.196], [0, 1.035, 0, 0.170, 0.196]], { seg: 14, capA: false, capB: false });
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) g.set({ color: BLACK, gloss: 0.6, bone: B.CHEST }).blob([0.168 - i * 0.002, 1.16 + i * 0.075, s * 0.05], [0.008, 0.010, 0.010], { seg: 5, rings: 4 });
  g.set({ color: RED, gloss: 0.1, bone: B.CHEST }).tube([[0, 1.43, 0, 0.082, 0.092], [0.005, 1.47, 0, 0.072, 0.078]], { seg: 10 });
  g.head();
  g.set({ ...cloth([0.86, 0.86, 0.82], 0.08, 0), bone: B.HEAD, mask: 256 }).tube([[-0.008, 1.655, 0, 0.114, 0.101], [-0.008, 1.725, 0, 0.114, 0.101], [-0.012, 1.80, 0, 0.142, 0.130], [-0.012, 1.845, 0, 0.128, 0.118], [-0.012, 1.86, 0, 0.06, 0.055]], { seg: 13 });
  g.set({ ...cloth([0.86, 0.86, 0.82], 0.08, 0), bone: B.HEAD, mask: 512 }).tube([[-0.008, 1.650, 0, 0.115, 0.102], [-0.010, 1.722, 0, 0.113, 0.100], [-0.010, 1.735, 0, 0.09, 0.08]], { seg: 13 });
  return g;
}

function apron(x, z, y0, y1) {
  const p = [], f = [], n = 7, m = 5;
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const a = (j / n - 0.5) * 2.1, k = i / m; p.push([Math.cos(a) * (x + 0.012 * k), y0 + (y1 - y0) * k, Math.sin(a) * (z + 0.02 + 0.02 * k)]); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; f.push([a, a + 1, a + n + 1], [a + 1, a + n + 2, a + n + 1]); }
  return [p, f, (i, q) => [B.PELVIS, q[2] >= 0 ? B.THR : B.THL, Math.min(0.8, Math.max(0, (0.92 - q[1]) * 2.4)) * Math.min(1, Math.abs(q[2]) * 9 + 0.35)]];
}

function tech() {
  const g = new Figure(), blue = cloth([0.20, 0.285, 0.36], 0.10);
  g.legs(blue, { r: 1.08, boot: [0.10, 0.075, 0.045], tall: 0.18, gloss: 0.35 }).torso(blue, 1.06).arms(blue, { r: 1.1, bare: true });
  g.set({ color: LEATHER, gloss: 0.3, bone: B.PELVIS }).tube([[0, 0.945, 0, 0.158, 0.188], [0, 0.985, 0, 0.158, 0.188]], { seg: 14, capA: false, capB: false }).blob([0.02, 0.90, 0.19], [0.055, 0.065, 0.03], { square: 0.5, seg: 8, rings: 5 }).blob([-0.05, 0.90, -0.19], [0.06, 0.07, 0.032], { square: 0.5, seg: 8, rings: 5 });
  g.set({ color: STEEL, gloss: 0.7, metal: 0.8, bone: B.PELVIS }).tube([[0.03, 0.86, 0.205, 0.010], [0.03, 0.98, 0.205, 0.010]], { seg: 6 });
  g.set({ color: [0.70, 0.62, 0.14], gloss: 0.4, bone: B.CHEST }).blob([0.155, 1.28, 0.07], [0.010, 0.035, 0.03], { square: 0.4, seg: 6, rings: 4 });
  g.head();
  g.set({ color: [0.82, 0.64, 0.06], gloss: 0.75, bone: B.HEAD, mask: 256 }).blob([-0.005, 1.665, 0], [0.135, 0.108, 0.120], { seg: 13, rings: 8, cut: (v) => { v.y = Math.max(v.y, 0); } }).tube([[0.012, 1.660, 0, 0.158, 0.130], [0.008, 1.674, 0, 0.140, 0.122]], { seg: 14 }).blob([-0.005, 1.765, 0], [0.11, 0.016, 0.018], { seg: 8, rings: 4 }); // hard hat
  g.set({ color: [0.75, 0.12, 0.06], gloss: 0.5, bone: B.HEAD, mask: 512 }).blob([0, 1.595, 0.112], [0.036, 0.046, 0.024], { seg: 8, rings: 5 }).blob([0, 1.595, -0.112], [0.036, 0.046, 0.024], { seg: 8, rings: 5 }).tube([[0, 1.60, 0.113, 0.009], [0, 1.70, 0.094, 0.009], [0, 1.757, 0, 0.010], [0, 1.70, -0.094, 0.009], [0, 1.60, -0.113, 0.009]], { seg: 5 }); // ear defenders
  return g;
}

function operator() {
  const g = new Figure(), wool = cloth([0.30, 0.33, 0.27], 0.03), trouser = cloth([0.10, 0.10, 0.12], 0.05, 0);
  g.legs(trouser, { boot: [0.10, 0.09, 0.08], tall: 0.13, gloss: 0.5 }).torso(wool, 1.1).arms(wool, { r: 1.12 });
  g.set({ ...wool, bone: B.CHEST }).tube([[0, 1.42, 0, 0.088, 0.098], [0.005, 1.49, 0, 0.076, 0.080]], { seg: 11 }).set({ ...cloth([0.22, 0.24, 0.20], 0.03), bone: B.PELVIS }).tube([[0, 0.86, 0, 0.160, 0.190], [0, 0.91, 0, 0.162, 0.192]], { seg: 14 });
  g.head();
  g.set({ color: [0.05, 0.055, 0.06], gloss: 0.6, bone: B.HEAD });
  for (const s of [1, -1]) g.blob([-0.002, 1.597, s * 0.112], [0.043, 0.050, 0.026], { seg: 9, rings: 5 });
  g.tube([[0, 1.62, 0.114, 0.011], [-0.005, 1.71, 0.098, 0.012], [-0.008, 1.772, 0, 0.014], [-0.005, 1.71, -0.098, 0.012], [0, 1.62, -0.114, 0.011]], { seg: 6 }).tube([[0.03, 1.575, 0.118, 0.006], [0.09, 1.545, 0.095, 0.006], [0.128, 1.538, 0.05, 0.007]], { seg: 5 }).blob([0.132, 1.538, 0.042], [0.013, 0.012, 0.014], { seg: 6, rings: 4 });
  g.set({ slot: SLOT.LED, color: [0.3, 1.0, 0.5], glow: 1, bone: B.HEAD }).blob([-0.002, 1.60, 0.138], [0.010, 0.010, 0.005], { seg: 6, rings: 4 }).blob([-0.002, 1.60, -0.138], [0.010, 0.010, 0.005], { seg: 6, rings: 4 });
  return g;
}

function officer() {
  const g = new Figure(), navy = cloth(NAVY.map((c) => c * 1.7), 0.16);
  g.legs(cloth([0.03, 0.04, 0.075], 0.1, 0), { boot: BLACK, tall: 0.14, gloss: 0.85 }).torso(navy, 1.08).skirt(0.98, 0.46, 0.155, 0.235, navy, 1.1).arms(navy, { r: 1.1 });
  coatFront(g, 1.0); g.limbs((s, b) => { for (let i = 0; i < 2; i++) g.set({ color: GOLD, gloss: 0.8, metal: 0.6, bone: b.la }).tube([[0, 0.905 + i * 0.028, s * 0.213, 0.060, 0.056], [0, 0.918 + i * 0.028, s * 0.212, 0.060, 0.056]], { seg: 9 }); });
  g.set({ color: GOLD, gloss: 0.7, metal: 0.6, bone: B.PELVIS }).tube([[0.10, 0.90, 0.15, 0.012], [0.11, 0.82, 0.165, 0.016]], { seg: 6 }); // keys
  g.head(); g.cap({ color: [0.80, 0.80, 0.76], gloss: 0.2 }, BLACK, { badge: GOLD });
  pistol(g);
  return g;
}

function coatFront(g, k) {
  g.set({ color: WHITE, gloss: 0.15, bone: B.CHEST }).blob([0.135 * k, 1.36, 0], [0.022, 0.075, 0.040], { seg: 7, rings: 5, turn: [0, 0, 0.35] }).set({ color: BLACK, gloss: 0.3, bone: B.CHEST }).blob([0.155 * k, 1.345, 0], [0.010, 0.065, 0.014], { seg: 6, rings: 5, turn: [0, 0, 0.3] });
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) g.set({ color: GOLD, gloss: 0.9, metal: 0.8, bone: i > 1 ? B.CHEST : B.PELVIS }).blob([0.160 * k, 0.96 + i * 0.085, s * 0.052], [0.010, 0.013, 0.013], { seg: 6, rings: 4 });
}

function pistol(g) {
  g.set({ color: [0.06, 0.065, 0.07], gloss: 0.7, metal: 0.6, bone: B.TOOL, mask: VAR.GUN }).blob([0.11, 0.035, 0], [0.11, 0.022, 0.015], { square: 0.4, seg: 8, rings: 4 }).blob([0.02, -0.02, 0], [0.022, 0.050, 0.014], { square: 0.5, seg: 6, rings: 4, turn: [0, 0, -0.2] });
}

function guard() {
  const g = new Figure(), dark = cloth([0.090, 0.105, 0.115], 0.10), vest = { color: [0.040, 0.045, 0.052], gloss: 0.28, slot: 0 };
  g.legs(dark, { r: 1.12, boot: BLACK, tall: 0.26, gloss: 0.55 }).torso(dark, 1.06).arms(dark, { r: 1.12, hand: { slot: 0, color: [0.04, 0.042, 0.045], gloss: 0.3 } });
  g.set({ ...vest, bone: B.CHEST }).tube([[0, 1.02, 0, 0.170, 0.198], [0.004, 1.10, 0, 0.178, 0.206], [0.01, 1.28, 0, 0.184, 0.212], [0.004, 1.37, 0, 0.165, 0.180], [0, 1.42, 0, 0.12, 0.13]], { seg: 13 });
  for (let i = -1; i < 2; i++) g.set({ color: [0.060, 0.066, 0.072], gloss: 0.3, bone: B.CHEST }).blob([0.190, 1.12, i * 0.095], [0.030, 0.056, 0.040], { square: 0.4, seg: 8, rings: 5 });
  g.set({ color: REFLECT, gloss: 0.9, bone: B.CHEST }).blob([0.187, 1.31, 0], [0.006, 0.018, 0.10], { square: 0.4, seg: 8, rings: 4 }).set({ ...vest, bone: B.CHEST }).blob([-0.185, 1.22, 0], [0.055, 0.13, 0.12], { square: 0.5, seg: 9, rings: 6 });
  g.limbs((s, b) => g.set({ color: BLACK, gloss: 0.5, bone: b.sh }).blob([0.055, 0.475, s * 0.09], [0.034, 0.062, 0.056], { square: 0.7, seg: 8, rings: 5 }).set({ color: BLACK, gloss: 0.4, bone: b.ua }).blob([0, 1.40, s * 0.215], [0.080, 0.055, 0.050], { seg: 8, rings: 5 }));
  g.head({ hair: false });
  g.set({ color: [0.10, 0.115, 0.12], gloss: 0.55, bone: B.HEAD }).blob([-0.012, 1.640, 0], [0.142, 0.138, 0.130], { seg: 13, rings: 9, cut: (v) => { v.y = Math.max(v.y, v.x > 0.02 ? 0.012 : -0.055); } }).tube([[0.0, 1.648, 0, 0.152, 0.136], [0, 1.664, 0, 0.142, 0.130]], { seg: 13 });
  g.set({ color: BLACK, gloss: 0.4, bone: B.HEAD }).tube([[-0.02, 1.58, 0.100, 0.010], [0.05, 1.485, 0.060, 0.010], [0.07, 1.475, 0, 0.012], [0.05, 1.485, -0.060, 0.010], [-0.02, 1.58, -0.100, 0.010]], { seg: 5 }).tube([[0.128, 1.695, 0.0, 0.034], [0.165, 1.695, 0, 0.036]], { seg: 9 });
  g.set({ slot: SLOT.LAMP, color: [1, 1, 1], glow: 1, bone: B.HEAD }).blob([0.168, 1.695, 0], [0.012, 0.029, 0.029], { seg: 9, rings: 5 });
  const gun = { color: [0.050, 0.055, 0.060], gloss: 0.6, metal: 0.5, bone: B.TOOL, mask: VAR.GUN };
  g.set(gun).blob([0.10, 0, 0], [0.17, 0.036, 0.020], { square: 0.35, seg: 8, rings: 5 }).tube([[0.26, 0.012, 0, 0.026], [0.42, 0.012, 0, 0.024]], { seg: 7 }).tube([[0.42, 0.012, 0, 0.011], [0.56, 0.012, 0, 0.011]], { seg: 6 }).blob([-0.14, -0.022, 0], [0.10, 0.040, 0.016], { square: 0.5, seg: 7, rings: 4 }).blob([0.12, -0.085, 0], [0.026, 0.070, 0.015], { square: 0.5, seg: 6, rings: 4, turn: [0, 0, 0.25] }).blob([0.015, -0.062, 0], [0.018, 0.048, 0.014], { square: 0.5, seg: 6, rings: 4, turn: [0, 0, -0.3] }).blob([0.10, 0.052, 0], [0.055, 0.014, 0.012], { square: 0.5, seg: 6, rings: 4 });
  return g;
}

function burner() {
  const g = new Figure(), drab = cloth([0.21, 0.175, 0.125], 0.08), hide = { color: [0.235, 0.115, 0.050], gloss: 0.32, slot: 0 };
  g.legs(drab, { r: 1.18, boot: [0.06, 0.05, 0.04], tall: 0.24, gloss: 0.4 }).torso(drab, 1.16).arms(drab, { r: 1.24, hand: { slot: 0, color: [0.30, 0.17, 0.07], gloss: 0.25 } });
  g.limbs((s, b) => g.set({ color: [0.30, 0.17, 0.07], gloss: 0.25, bone: b.la }).tube([[0, 1.02, s * 0.210, 0.078, 0.074], [0, 0.88, s * 0.214, 0.066, 0.062]], { seg: 9 }));
  g.set({ ...hide, bone: B.PELVIS }).mesh(...apron(0.185, 0.18, 1.04, 0.34)).set({ ...hide, bone: B.CHEST }).blob([0.166, 1.18, 0], [0.022, 0.17, 0.125], { square: 0.45, seg: 9, rings: 6, turn: [0, 0, 0.05] }).tube([[0, 1.00, 0, 0.172, 0.200], [0, 1.04, 0, 0.172, 0.200]], { seg: 14, capA: false, capB: false });
  for (const s of [1, -1]) { // twin tanks: red fuel, grey oxygen
    g.set({ color: s > 0 ? [0.52, 0.10, 0.05] : [0.30, 0.33, 0.34], gloss: 0.7, metal: 0.25, bone: B.CHEST }).tube([[-0.245, 0.96, s * 0.078, 0.052], [-0.245, 0.985, s * 0.078, 0.076], [-0.245, 1.40, s * 0.078, 0.076], [-0.245, 1.455, s * 0.078, 0.046], [-0.245, 1.475, s * 0.078, 0.020]], { seg: 10 });
    g.set({ color: BRASS, gloss: 0.8, metal: 0.8, bone: B.CHEST }).tube([[-0.245, 1.47, s * 0.078, 0.018], [-0.245, 1.52, s * 0.078, 0.022]], { seg: 6 });
  }
  g.set({ color: BLACK, gloss: 0.5, bone: B.CHEST }).tube([[-0.24, 1.50, 0.08, 0.013], [-0.18, 1.55, 0.18, 0.013], [-0.03, 1.46, 0.25, 0.013], [0.03, 1.30, 0.26, 0.013]], { seg: 6 });
  g.head({ hair: false, beard: false });
  g.set({ color: [0.16, 0.13, 0.10], gloss: 0.15, bone: B.HEAD }).blob([-0.02, 1.625, 0], [0.122, 0.142, 0.110], { seg: 12, rings: 8, cut: (v) => { if (v.x > 0.03) v.y = Math.max(v.y, 0.03); } }); // hood
  g.set({ color: [0.20, 0.21, 0.22], gloss: 0.5, metal: 0.4, bone: B.HEAD }).blob([0.085, 1.590, 0], [0.080, 0.155, 0.112], { square: 0.55, seg: 12, rings: 7, cut: (v) => { if (v.x < 0) v.x *= 0.2; if (v.y < 0) v.z *= 1 + v.y * 1.8; } }); // mask
  g.set({ slot: SLOT.PORT, color: [1.0, 0.52, 0.12], glow: 0.7, gloss: 0.9, bone: B.HEAD }).blob([0.158, 1.625, 0], [0.012, 0.022, 0.066], { square: 0.4, seg: 8, rings: 4 });
  g.set({ color: BRASS, gloss: 0.7, metal: 0.8, bone: B.TOOL }).tube([[0.0, 0.0, 0, 0.018], [0.22, 0.010, 0, 0.018]], { seg: 7 }).set({ color: STEEL, gloss: 0.7, metal: 0.8, bone: B.TOOL }).tube([[0.22, 0.010, 0, 0.013], [0.42, 0.018, 0, 0.012], [0.50, -0.012, 0, 0.018]], { seg: 7 });
  g.set({ slot: SLOT.LED, color: [0.35, 0.62, 1.0], glow: 1, bone: B.TOOL }).blob([0.525, -0.022, 0], [0.030, 0.012, 0.012], { seg: 6, rings: 4 });
  return g;
}

function captain() {
  const g = new Figure(), coat = cloth([0.050, 0.058, 0.090], 0.18);
  g.legs(cloth([0.03, 0.035, 0.05], 0.1, 0), { boot: BLACK, tall: 0.30, gloss: 0.8 }).torso(coat, 1.16).skirt(0.99, 0.24, 0.165, 0.275, coat, 1.12).arms(coat, { r: 1.2, hand: { slot: 0, color: [0.05, 0.045, 0.04], gloss: 0.4 } });
  coatFront(g, 1.09);
  g.set({ ...coat, bone: B.CHEST }).tube([[-0.02, 1.40, 0, 0.125, 0.150], [-0.035, 1.50, 0, 0.130, 0.140], [-0.035, 1.51, 0, 0.115, 0.125]], { seg: 12, capB: false }); // turned-up collar
  g.limbs((s, b) => { for (let i = 0; i < 4; i++) g.set({ color: GOLD, gloss: 0.8, metal: 0.6, bone: b.la }).tube([[0, 0.895 + i * 0.026, s * 0.213, 0.066, 0.062], [0, 0.908 + i * 0.026, s * 0.212, 0.066, 0.062]], { seg: 9 }); g.set({ color: GOLD, gloss: 0.7, metal: 0.6, bone: B.CHEST }).blob([0, 1.432, s * 0.170], [0.050, 0.012, 0.055], { square: 0.5, seg: 8, rings: 4 }); });
  g.head(); g.cap({ color: [0.88, 0.88, 0.84], gloss: 0.25 }, BLACK, { tall: 0.055, wide: 1.2, badge: GOLD });
  g.set({ color: GOLD, gloss: 0.8, metal: 0.7, bone: B.HEAD }).tube([[0.003, 1.690, 0, 0.121, 0.108], [0.003, 1.698, 0, 0.121, 0.108]], { seg: 12 });
  pistol(g);
  return g;
}

function suit() {
  const g = new Figure(), hull = { color: [0.27, 0.165, 0.060], gloss: 0.66, metal: 0.55, slot: 0 }, dark = { color: [0.070, 0.062, 0.054], gloss: 0.55, metal: 0.6, slot: 0 }, trim = { color: BRASS, gloss: 0.85, metal: 0.9, slot: 0 };
  g.set({ ...hull, bone: B.CHEST }).tube([[0, 1.02, 0, 0.30, 0.34], [0, 1.12, 0, 0.39, 0.42], [0, 1.36, 0, 0.44, 0.47], [0, 1.60, 0, 0.40, 0.44], [0, 1.74, 0, 0.30, 0.33]], { seg: 16 });
  for (const [y, a, b] of [[1.10, 0.392, 0.42], [1.63, 0.395, 0.435]]) g.set({ ...trim, bone: B.CHEST }).tube([[0, y - 0.022, 0, a, b], [0, y - 0.02, 0, a + 0.022, b + 0.022], [0, y + 0.02, 0, a + 0.022, b + 0.022], [0, y + 0.022, 0, a, b]], { seg: 16 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.set({ ...trim, bone: B.CHEST }).blob([Math.cos(a) * 0.425, 1.63, Math.sin(a) * 0.465], [0.016, 0.016, 0.016], { seg: 5, rings: 4 }); }
  g.set({ ...dark, bone: B.PELVIS }).blob([0, 0.97, 0], [0.31, 0.16, 0.33], { seg: 12, rings: 7, square: 0.7 });
  g.set({ ...hull, bone: B.HEAD }).blob([0, 1.93, 0], [0.31, 0.32, 0.32], { seg: 16, rings: 10 }).set({ ...trim, bone: B.HEAD }).tube([[0, 1.70, 0, 0.27, 0.29], [0, 1.75, 0, 0.31, 0.33], [0, 1.80, 0, 0.29, 0.31]], { seg: 16 });
  const port = (dir, r, up = 0) => { const c = Math.cos(dir), s = Math.sin(dir), at = (d) => [c * d, 1.95 + up + d * 0.05, s * d]; g.set({ ...trim, bone: B.HEAD }).tube([[...at(0.255), r * 1.35], [...at(0.335), r * 1.30], [...at(0.345), r * 1.05]].map((q) => [q[0], q[1], q[2], q[3]]), { seg: 12 }); g.set({ slot: SLOT.PORT, color: [1.0, 0.80, 0.45], glow: 1, gloss: 0.95, bone: B.HEAD }).blob(at(0.335), [0.028, r, r], { seg: 10, rings: 7, turn: [0, -dir, 0] }); };
  port(0, 0.115); port(0.95, 0.080); port(-0.95, 0.080); port(0, 0.055, 0.19);
  g.set({ color: [0.12, 0.12, 0.12], gloss: 0.5, metal: 0.5, bone: B.HEAD }).tube([[0.02, 2.24, 0, 0.05], [0.10, 2.27, 0, 0.06], [0.17, 2.27, 0, 0.075]], { seg: 10 }).set({ slot: SLOT.LAMP, color: [1, 1, 1], glow: 1, bone: B.HEAD }).blob([0.178, 2.27, 0], [0.016, 0.062, 0.062], { seg: 10, rings: 5 });
  g.limbs((s, b) => {
    g.set({ ...dark, bone: b.ua }).blob([0, 1.60, s * 0.47], [0.155, 0.155, 0.135], { seg: 10, rings: 7 }).set({ ...hull, bone: b.ua }).tube([[0, 1.55, s * 0.50, 0.13], [0, 1.42, s * 0.54, 0.145], [0, 1.28, s * 0.555, 0.125]], { seg: 11 });
    g.set({ ...dark, bone: b.la }).blob([0, 1.22, s * 0.56], [0.128, 0.118, 0.128], { seg: 10, rings: 7 }).set({ ...hull, bone: b.la }).tube([[0, 1.18, s * 0.565, 0.118], [0, 1.04, s * 0.575, 0.140], [0, 0.93, s * 0.58, 0.112]], { seg: 11 }).set({ ...trim, bone: b.la }).tube([[0, 0.955, s * 0.578, 0.130], [0, 0.925, s * 0.58, 0.130]], { seg: 11 });
    for (const q of s > 0 ? [-0.5, 0.5] : [-0.35, 0.35]) g.set({ ...dark, bone: b.ha }).tube([[0.02 * q, 0.90, s * 0.58, 0.050], [0.17 * q, 0.80, s * 0.58, 0.046], [0.19 * q, 0.70, s * 0.58, 0.038], [0.05 * q, 0.60, s * 0.58, 0.016]], { seg: 7 });
    g.set({ ...dark, bone: b.ha }).blob([0, 0.88, s * 0.58], [0.085, 0.065, 0.085], { seg: 9, rings: 6 });
    g.set({ ...dark, bone: b.th }).blob([0, 0.88, s * 0.20], [0.170, 0.14, 0.155], { seg: 10, rings: 7 }).set({ ...hull, bone: b.th }).tube([[0, 0.86, s * 0.21, 0.150], [0, 0.72, s * 0.22, 0.165], [0, 0.60, s * 0.22, 0.140]], { seg: 11 });
    g.set({ ...dark, bone: b.sh }).blob([0, 0.52, s * 0.22], [0.145, 0.115, 0.145], { seg: 10, rings: 7 }).set({ ...hull, bone: b.sh }).tube([[0, 0.50, s * 0.22, 0.140], [0, 0.32, s * 0.22, 0.165], [0, 0.15, s * 0.22, 0.140]], { seg: 11 }).set({ ...trim, bone: b.sh }).tube([[0, 0.33, s * 0.22, 0.175], [0, 0.29, s * 0.22, 0.175]], { seg: 11 });
    g.set({ ...dark, bone: b.ft }).blob([0.06, 0.075, s * 0.22], [0.235, 0.080, 0.150], { square: 0.6, seg: 10, rings: 6, cut: (v) => { if (v.x > 0.02 && v.y > 0) v.y *= 1 - v.x * 1.8; } });
  });
  g.set({ ...dark, bone: B.CHEST }).blob([-0.42, 1.40, 0], [0.13, 0.27, 0.26], { square: 0.45, seg: 10, rings: 6 }).set({ color: [0.45, 0.10, 0.05], gloss: 0.6, metal: 0.2, bone: B.CHEST });
  for (const s of [1, -1]) g.tube([[-0.52, 1.16, s * 0.12, 0.06], [-0.52, 1.18, s * 0.12, 0.085], [-0.52, 1.58, s * 0.12, 0.085], [-0.52, 1.64, s * 0.12, 0.045]], { seg: 10 });
  g.set({ color: [0.55, 0.17, 0.05], gloss: 0.5, bone: B.CHEST, mask: VAR.HANDS }).tube([[-0.46, 1.66, 0.05, 0.036], [-0.60, 1.86, 0.10, 0.036], [-0.52, 2.10, 0.14, 0.036], [-0.30, 2.16, 0.12, 0.036], [-0.16, 2.08, 0.08, 0.036]], { seg: 8 }); // the air hose: the weak point, so it is bright
  return g;
}

function diver() {
  const g = new Figure(), canvas = cloth([0.40, 0.35, 0.24], 0.08), trim = { color: BRASS, gloss: 0.85, metal: 0.9, slot: 0 };
  g.legs(canvas, { r: 1.26, boot: [0.16, 0.13, 0.10], tall: 0.16, gloss: 0.5 }).torso(canvas, 1.22).arms(canvas, { r: 1.3, hand: { slot: 0, color: [0.16, 0.11, 0.07], gloss: 0.4 } });
  g.set({ ...trim, bone: B.CHEST }).tube([[0, 1.32, 0, 0.215, 0.225], [0, 1.40, 0, 0.185, 0.200], [0, 1.47, 0, 0.128, 0.128]], { seg: 14 });
  g.set({ color: [0.20, 0.20, 0.20], gloss: 0.4, metal: 0.6, bone: B.CHEST }).blob([0.185, 1.20, 0], [0.035, 0.075, 0.085], { square: 0.5, seg: 8, rings: 5 });
  g.set({ color: LEATHER, gloss: 0.3, bone: B.PELVIS }).tube([[0, 0.94, 0, 0.180, 0.212], [0, 0.99, 0, 0.180, 0.212]], { seg: 14, capA: false, capB: false });
  g.set({ ...trim, bone: B.HEAD }).blob([0, 1.615, 0], [0.175, 0.180, 0.172], { seg: 15, rings: 10 }).tube([[0, 1.46, 0, 0.14, 0.14], [0, 1.50, 0, 0.15, 0.15]], { seg: 14 });
  for (const [a, r] of [[0, 0.070], [1.25, 0.052], [-1.25, 0.052]]) { const c = Math.cos(a), s = Math.sin(a); g.set({ ...trim, bone: B.HEAD }).tube([[c * 0.14, 1.625, s * 0.14, r * 1.35], [c * 0.195, 1.625, s * 0.195, r * 1.30], [c * 0.20, 1.625, s * 0.20, r * 1.05]], { seg: 11 }).set({ slot: SLOT.PORT, color: [0.95, 0.80, 0.50], glow: 0.6, gloss: 0.95, bone: B.HEAD }).blob([c * 0.192, 1.625, s * 0.192], [0.018, r, r], { seg: 9, rings: 6, turn: [0, -a, 0] }); }
  g.set({ color: [0.12, 0.12, 0.12], gloss: 0.5, bone: B.HEAD }).tube([[0.03, 1.80, 0, 0.032], [0.09, 1.82, 0, 0.042]], { seg: 8 }).set({ slot: SLOT.LAMP, color: [1, 1, 1], glow: 1, bone: B.HEAD }).blob([0.094, 1.82, 0], [0.012, 0.034, 0.034], { seg: 8, rings: 5 });
  g.set({ color: [0.42, 0.12, 0.05], gloss: 0.4, bone: B.CHEST }).tube([[-0.10, 1.74, 0, 0.022], [-0.24, 1.72, 0.03, 0.022], [-0.29, 1.55, 0.06, 0.022], [-0.24, 1.36, 0.08, 0.022], [-0.17, 1.24, 0.08, 0.022]], { seg: 7 }).blob([-0.20, 1.18, 0], [0.075, 0.15, 0.13], { square: 0.5, seg: 9, rings: 6 });
  return g;
}

export const KINDS = { hand, cook, tech, operator, officer, guard, burner, captain, suit, diver };
export const frameOf = (kind) => (kind === 'suit' ? BIG : FRAME);
