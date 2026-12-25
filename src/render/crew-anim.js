// How people hold themselves. Every pose is a list of joint angles worked out from the state and the clock; changes between poses melt away.
import { B, frameOf } from './crew-shapes.js';

// Raw angles: + turns forward toward up (a leg swings forward, a back leans backward, a head looks up).
const P = { X: 0, Y: 1, PITCH: 2, ROLL: 3, BACK: 4, TWIST: 5, NECK: 6, LOOK: 7, TILT: 8, RA: 9, RO: 10, RE: 11, LA: 12, LO: 13, LE: 14, RH: 15, RS: 16, RK: 17, RF: 18, LH: 19, LS: 20, LK: 21, LF: 22, TOOL: 23, TX: 24, TY: 25, YAW: 26, N: 27 };
const { sin, cos, abs, max, min, PI } = Math;
const mix = (a, b, k) => a + (b - a) * k;

const POSES = {
  stand(o, h, a, t) {
    const s = a.seed, shift = sin(t * 0.45 + s * 20), b = sin(t * 1.6 + s * 9);
    o[P.BACK] = 0.015 * b; o[P.NECK] = 0.03 * b; o[P.ROLL] = 0.03 * shift; o[P.RS] = 0.05 + 0.04 * shift; o[P.LS] = 0.05 - 0.04 * shift; o[P.RK] = 0.05 + 0.10 * max(0, shift); o[P.LK] = 0.05 + 0.10 * max(0, -shift); o[P.RH] = o[P.RK] * 0.5; o[P.LH] = o[P.LK] * 0.5;
    o[P.RA] = 0.05 + 0.04 * b; o[P.LA] = 0.03 - 0.04 * b; o[P.RE] = 0.25; o[P.LE] = 0.22; o[P.RO] = o[P.LO] = 0.10;
    // Now and then: look about, rub the neck, fold the arms, check a watch.
    const f = (t * 0.11 + s * 7) % 1, w = max(0, 1 - abs(f - 0.5) * 6), act = Math.floor(t * 0.11 + s * 7 + s * 100) % 4, e = w * w * (3 - 2 * w);
    o[P.LOOK] = 0.35 * sin(t * 0.5 + s * 30) * (sin(t * 0.23 + s * 11) > 0 ? 1 : 0.2);
    if (act === 1) { o[P.RA] = mix(o[P.RA], 2.2, e); o[P.RE] = mix(o[P.RE], 2.2, e); o[P.RO] = mix(o[P.RO], 0.5, e); o[P.NECK] -= 0.25 * e; }
    if (act === 2) { o[P.RA] = mix(o[P.RA], 0.75, e); o[P.LA] = mix(o[P.LA], 0.65, e); o[P.RE] = mix(o[P.RE], 1.75, e); o[P.LE] = mix(o[P.LE], 1.75, e); o[P.RO] = mix(o[P.RO], -0.35, e); o[P.LO] = mix(o[P.LO], -0.35, e); }
    if (act === 3) { o[P.LA] = mix(o[P.LA], 0.7, e); o[P.LE] = mix(o[P.LE], 1.5, e); o[P.LO] = mix(o[P.LO], -0.2, e); o[P.NECK] -= 0.35 * e; }
  },
  walk(o, h, a) {
    const p = h.phase || 0, s = sin(p), c = cos(p);
    o[P.BACK] = -0.05; o[P.TWIST] = 0.12 * s; o[P.RH] = 0.50 * s + 0.06; o[P.LH] = -0.50 * s + 0.06; o[P.RK] = 0.10 + 0.75 * max(0, c) ** 1.5; o[P.LK] = 0.10 + 0.75 * max(0, -c) ** 1.5; o[P.RF] = 0.18 * s; o[P.LF] = -0.18 * s;
    o[P.RA] = -0.45 * s; o[P.LA] = 0.45 * s; o[P.RE] = 0.35 + 0.15 * max(0, -s); o[P.LE] = 0.35 + 0.15 * max(0, s); o[P.RO] = o[P.LO] = 0.09; o[P.Y] = 0.012 * abs(c); o[P.RS] = o[P.LS] = 0.02; o[P.ROLL] = 0.025 * c;
  },
  run(o, h, a, t) {
    const p = h.phase || 0, s = sin(p), c = cos(p), panic = h.host ? 0 : max(0, ((h.fear || 0) - 0.45) * 1.8) * (h.weapon ? 0.25 : 1);
    o[P.BACK] = -0.24; o[P.NECK] = 0.18; o[P.TWIST] = 0.2 * s; o[P.RH] = 0.85 * s + 0.25; o[P.LH] = -0.85 * s + 0.25; o[P.RK] = 0.35 + 1.25 * max(0, c); o[P.LK] = 0.35 + 1.25 * max(0, -c); o[P.RF] = 0.25 * s; o[P.LF] = -0.25 * s; o[P.Y] = 0.05 * abs(c);
    o[P.RA] = -0.85 * s; o[P.LA] = 0.85 * s; o[P.RE] = o[P.LE] = 1.35; o[P.RO] = o[P.LO] = 0.16;
    if (panic > 0) { // arms up, hands flapping, looking back over the shoulder
      const w = min(1, panic), q = t * 17 + a.seed * 9; o[P.RA] = mix(o[P.RA], 2.35 + 0.35 * sin(q), w); o[P.LA] = mix(o[P.LA], 2.15 + 0.35 * sin(q * 1.13 + 2), w); o[P.RO] = mix(o[P.RO], 0.55, w); o[P.LO] = mix(o[P.LO], 0.55, w); o[P.RE] = mix(1.35, 0.75 + 0.4 * sin(q * 0.9), w); o[P.LE] = mix(1.35, 0.8 + 0.4 * cos(q), w);
      o[P.LOOK] = -1.2 * w * max(0, sin(t * 1.9 + a.seed * 20));
    }
  },
  climb(o, h) { const p = h.phase || 0, s = sin(p), e = 0.5 + 0.5 * s, f = 1 - e; o[P.YAW] = PI / 2; o[P.RA] = 2.0 + 0.75 * e; o[P.LA] = 2.0 + 0.75 * f; o[P.RE] = 1.0 - 0.8 * e; o[P.LE] = 1.0 - 0.8 * f; o[P.RO] = o[P.LO] = 0.12; o[P.RH] = 0.5 + 0.9 * f; o[P.LH] = 0.5 + 0.9 * e; o[P.RK] = 0.7 + 1.0 * f; o[P.LK] = 0.7 + 1.0 * e; o[P.RS] = o[P.LS] = 0.14; o[P.NECK] = 0.25; o[P.ROLL] = 0.06 * s; },
  aim(o, h, a, t) {
    let e = Math.atan2(-sin(h.aim || 0), abs(cos(h.aim || 0))); const kick = min(1, h.flash || 0), shake = (h.host ? 0 : h.fear || 0) * 0.05; e += shake * sin(t * 23 + a.seed * 5) + kick * 0.07;
    o[P.YAW] = 0.36; o[P.BACK] = -0.06 + e * 0.25 + kick * 0.05; o[P.NECK] = e * 0.45 - 0.06; o[P.RH] = -0.22; o[P.LH] = 0.34; o[P.RK] = 0.22; o[P.LK] = 0.30; o[P.RS] = o[P.LS] = 0.10; o[P.X] = -0.03 * kick;
    const w = h.weapon || a.tool; e -= o[P.BACK];
    if (w === 'carbine') { o[P.RA] = e + 0.55 - kick * 0.2; o[P.RE] = 1.35; o[P.RO] = 0.35; o[P.LA] = e + 1.10; o[P.LE] = 0.55; o[P.LO] = -0.38; o[P.TOOL] = e + kick * 0.05; o[P.TX] = 0.05 - kick * 0.05; o[P.TY] = 0.10; o[P.TWIST] = -0.25; }
    else if (w === 'torch') { o[P.RA] = e + 0.70; o[P.RE] = 0.75; o[P.RO] = 0.05; o[P.LA] = e + 0.85; o[P.LE] = 0.75; o[P.LO] = -0.35; o[P.TOOL] = 0.0; }
    else if (w === 'claw') { // winds up slowly, then falls like a hammer
      const u = min(1, h.wind || 0), k = u * u * (3 - 2 * u), hit = h.pose === 'shoot' ? 1 : 0; o[P.YAW] = 0.15;
      o[P.RA] = 0.5 + 2.1 * k + hit * 1.05 + e * 0.5; o[P.RE] = 0.5 + 0.7 * k - hit * 0.4; o[P.RO] = 0.2; o[P.LA] = 0.7 - 0.4 * k + hit * 0.8; o[P.LE] = 0.7; o[P.LO] = 0.2; o[P.BACK] = 0.05 + 0.20 * k - 0.40 * hit; o[P.TWIST] = -0.45 * k + 0.5 * hit; o[P.RH] = -0.2 - 0.2 * hit; o[P.LH] = 0.25 + 0.3 * hit; o[P.RK] = 0.2; o[P.LK] = 0.25 + 0.2 * hit; o[P.X] = 0.12 * hit; o[P.NECK] = 0;
    }
    else { o[P.RA] = e + 1.45 + kick * 0.25; o[P.RE] = 0.12; o[P.RO] = -0.18; o[P.LA] = e + 1.30 + kick * 0.2; o[P.LE] = 0.32; o[P.LO] = -0.42; o[P.TOOL] = 0; }
  },
  work(o, h, a, t) { const q = t * 2.2 + a.seed * 30, s = sin(q), rest = sin(t * 0.37 + a.seed * 9) > 0.8 ? 0.25 : 1; o[P.YAW] = 0.75; o[P.BACK] = -0.20 + 0.02 * s; o[P.NECK] = -0.22; o[P.LOOK] = 0.12 * sin(t * 0.7); o[P.RA] = 0.95 + 0.20 * s * rest; o[P.RE] = 0.95 + 0.30 * cos(q) * rest; o[P.LA] = 0.90 - 0.12 * sin(q * 0.5); o[P.LE] = 0.95 + 0.15 * s; o[P.RO] = 0.04; o[P.LO] = 0.04; o[P.LH] = 0.18; o[P.LK] = 0.14; o[P.RH] = -0.08; o[P.RS] = o[P.LS] = 0.08; },
  sit(o, h, a, t) { const b = sin(t * 1.3 + a.seed * 9); o[P.BACK] = -0.12 + 0.02 * b; o[P.NECK] = -0.08 + 0.05 * sin(t * 0.4 + a.seed * 5); o[P.LOOK] = 0.3 * sin(t * 0.33 + a.seed * 14); o[P.RH] = 1.48; o[P.LH] = 1.42; o[P.RK] = 1.50; o[P.LK] = 1.40; o[P.RS] = o[P.LS] = 0.12; o[P.RA] = 0.62; o[P.LA] = 0.58; o[P.RE] = 0.75; o[P.LE] = 0.80; o[P.RO] = 0.08; o[P.LO] = 0.08; },
  sleep(o, h, a, t) { const b = sin(t * 0.9 + a.seed * 9); o[P.PITCH] = PI / 2; o[P.YAW] = 0.40; o[P.BACK] = 0.02 * b; o[P.NECK] = -0.12; o[P.LOOK] = 0.5; o[P.RA] = 0.55 + 0.03 * b; o[P.RE] = 1.6; o[P.RO] = -0.3; o[P.LA] = 0.1; o[P.LE] = 0.3; o[P.LO] = 0.2; o[P.RK] = 0.5; o[P.RH] = 0.35; o[P.LK] = 0.1; },
  cower(o, h, a, t) { const q = sin(t * 21 + a.seed * 9) * 0.03; o[P.BACK] = -0.75 + q; o[P.NECK] = -0.45; o[P.RH] = 2.0; o[P.LH] = 1.75; o[P.RK] = 2.35; o[P.LK] = 2.15; o[P.RF] = 0.3; o[P.LF] = 0.3; o[P.RA] = 2.35 + q; o[P.LA] = 2.25 - q; o[P.RE] = 2.1; o[P.LE] = 2.0; o[P.RO] = 0.15; o[P.LO] = 0.15; o[P.RS] = o[P.LS] = 0.1; },
  scream(o, h, a, t) { const q = sin(t * 26) * 0.03; o[P.BACK] = 0.14 + q; o[P.NECK] = 0.22; o[P.RA] = 2.1 + q; o[P.LA] = 2.0 - q; o[P.RE] = 2.05; o[P.LE] = 2.05; o[P.RO] = 0.25; o[P.LO] = 0.25; o[P.RH] = 0.05; o[P.LH] = -0.3; o[P.RK] = 0.35; o[P.LK] = 0.3; },
  talk(o, h, a, t) { POSES.stand(o, h, a, t * 0.6); const q = t * 2.6 + a.seed * 20, w = 0.6 + 0.4 * sin(t * 0.9 + a.seed); o[P.RA] = 0.55 + 0.35 * sin(q) * w; o[P.RE] = 1.25 + 0.45 * sin(q * 1.31 + 1) * w; o[P.RO] = 0.12 + 0.18 * sin(q * 0.7); o[P.LA] = 0.25 + 0.15 * sin(q * 0.8 + 2); o[P.LE] = 0.9; o[P.NECK] = 0.08 * sin(q * 1.1); o[P.LOOK] = 0.1; },
  held(o, h, a, t) { // hung from the middle: limbs trail behind the motion, then kick
    const q = t * 13 + a.seed * 30, k = h.alive ? 1 : 0, vx = a.swingX, vy = a.swingY;
    o[P.PITCH] = -(h.a || 0) * (h.face || 1) * 0.7 + 0.25 * k; o[P.BACK] = 0.45 - vy * 0.02 + 0.12 * k * sin(q * 0.5); o[P.NECK] = 0.35 + 0.25 * k * sin(q * 0.41) - vy * 0.02; o[P.LOOK] = 0.4 * k * sin(q * 0.3);
    o[P.RA] = 0.5 - vx * 0.09 - vy * 0.10 + k * (0.7 + 0.8 * sin(q)); o[P.LA] = 0.4 - vx * 0.09 - vy * 0.10 + k * (0.6 + 0.8 * sin(q * 1.17 + 2)); o[P.RE] = 0.35 + k * (0.6 + 0.5 * cos(q)); o[P.LE] = 0.35 + k * (0.6 + 0.5 * cos(q * 1.1)); o[P.RO] = 0.35 + 0.02 * abs(vx); o[P.LO] = 0.35 + 0.02 * abs(vx);
    o[P.RH] = 0.15 - vx * 0.07 + k * (0.45 + 0.75 * sin(q * 0.83)); o[P.LH] = 0.05 - vx * 0.07 + k * (0.45 - 0.75 * sin(q * 0.83)); o[P.RK] = 0.35 + abs(vx) * 0.03 + k * (0.5 + 0.5 * cos(q * 0.83)); o[P.LK] = 0.30 + abs(vx) * 0.03 + k * (0.5 - 0.5 * cos(q * 0.83)); o[P.RS] = o[P.LS] = 0.15; o[P.RF] = o[P.LF] = -0.5;
  },
  eaten(o, h, a, t) { POSES.held(o, h, a, t); const k = a.gone; o[P.PITCH] += k * 1.2; for (const i of [P.RH, P.LH]) o[i] = mix(o[i], 1.9, k); for (const i of [P.RK, P.LK]) o[i] = mix(o[i], 2.2, k); for (const i of [P.RA, P.LA]) o[i] = mix(o[i], 1.2, k); o[P.BACK] = mix(o[P.BACK], -0.8, k); },
  fall(o, h, a, t) { // knocked down: sprawled, propped on the arms, getting up at the end
    const air = abs(h.vy || 0) > 2 && !h.onGround ? 1 : 0, up = max(0, min(1, 1 - (h.stun || 0) * 2.2)), q = t * 11 + a.seed * 9;
    o[P.PITCH] = mix(1.25, 0.2, up) - air * 0.3; o[P.BACK] = -0.35 - 0.25 * up; o[P.NECK] = -0.35; o[P.RA] = -0.5 + air * (1.8 + 0.6 * sin(q)); o[P.LA] = -0.6 + air * (1.7 + 0.6 * cos(q)); o[P.RE] = 0.25; o[P.LE] = 0.25; o[P.RO] = o[P.LO] = 0.45; o[P.RH] = 0.55 + 0.7 * up + air * 0.3 * sin(q); o[P.LH] = 0.30 + 0.8 * up - air * 0.3 * sin(q); o[P.RK] = 0.9 + 0.7 * up; o[P.LK] = 0.35 + 1.0 * up; o[P.RS] = o[P.LS] = 0.2;
  },
  dead(o, h, a) { // each one falls their own way; nobody lies like a plank
    const s = a.seed, back = s > 0.45, k = (n) => ((s * 997 * n) % 1); o[P.PITCH] = back ? 1.50 : -1.50; o[P.ROLL] = (k(1) - 0.5) * 0.7; o[P.BACK] = (k(2) - 0.5) * 0.3; o[P.TWIST] = (k(3) - 0.5) * 0.6; o[P.NECK] = back ? -0.1 : 0.2; o[P.LOOK] = (k(4) - 0.5) * 2.0;
    o[P.RA] = k(5) > 0.6 ? 2.8 : 0.05; o[P.LA] = k(6) > 0.75 ? 2.7 : 0; o[P.RE] = back ? 0.35 * k(7) : 0.1; o[P.LE] = back ? 0.5 * k(8) : 0.1; o[P.RO] = 0.3 + k(9) * 0.8; o[P.LO] = 0.25 + k(10) * 0.8; o[P.RH] = k(11) * 0.7 * (back ? 1 : 0.2); o[P.LH] = k(12) * 0.4 * (back ? 1 : 0.2); o[P.RK] = k(13) * 1.1; o[P.LK] = k(14) * 0.6; o[P.RS] = 0.1 + k(15) * 0.25; o[P.LS] = 0.1 + k(16) * 0.25; o[P.RF] = o[P.LF] = -0.4; o[P.YAW] = 0.25 * (k(17) - 0.3);
  },
  dazed(o, h, a, t) { const s = sin(t * 1.1 + a.seed * 7); o[P.BACK] = -0.28 + 0.05 * s; o[P.NECK] = -0.45 + 0.10 * s; o[P.TILT] = 0.25 * s; o[P.RH] = 0.05; o[P.LH] = 0.12; o[P.RK] = 1.60; o[P.LK] = 1.66; o[P.RF] = o[P.LF] = -1.2; o[P.RA] = -0.05 + 0.05 * s; o[P.LA] = 0.10; o[P.RE] = 0.2; o[P.LE] = 0.15; o[P.RO] = o[P.LO] = 0.16; o[P.RS] = o[P.LS] = 0.1; o[P.ROLL] = 0.06 * s; },
  swim(o, h, a, t) { const q = t * 4.2 + a.seed * 9, go = min(1, abs(h.vx || 0) * 0.8); o[P.PITCH] = -0.35 - 0.75 * go; o[P.NECK] = 0.45 * go + 0.1; o[P.RA] = 1.2 + 1.1 * sin(q); o[P.LA] = 1.2 + 1.1 * sin(q + 0.5); o[P.RO] = 0.45 + 0.4 * cos(q); o[P.LO] = 0.45 + 0.4 * cos(q); o[P.RE] = o[P.LE] = 0.5 + 0.4 * cos(q); o[P.RH] = 0.35 * sin(q * 2); o[P.LH] = -0.35 * sin(q * 2); o[P.RK] = 0.35 + 0.3 * cos(q * 2); o[P.LK] = 0.35 - 0.3 * cos(q * 2); o[P.RF] = o[P.LF] = -0.7; },
};
POSES.shoot = POSES.aim;
const FREE = new Set(['held', 'eaten', 'swim', 'climb']);   // not standing on anything
const SNAP = { held: 0.10, shoot: 0.05, aim: 0.14, fall: 0.10, dead: 0.16, eaten: 0.2 };
const GUN_LOW = -0.75;

const makeMats = () => Array.from({ length: 16 }, () => new Float32Array(12));
// m = a * T(joint) * R * T(-joint), for the small set of rotations a joint needs.
function joint(out, a, j, rz, rx = 0, ry = 0) {
  const cz = cos(rz), sz = sin(rz), cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry);
  // R = Ry * Rx * Rz
  const r00 = cy * cz + sy * sx * sz, r01 = -cy * sz + sy * sx * cz, r02 = sy * cx, r10 = cx * sz, r11 = cx * cz, r12 = -sx, r20 = -sy * cz + cy * sx * sz, r21 = sy * sz + cy * sx * cz, r22 = cy * cx;
  const tx = j[0] - (r00 * j[0] + r01 * j[1] + r02 * j[2]), ty = j[1] - (r10 * j[0] + r11 * j[1] + r12 * j[2]), tz = j[2] - (r20 * j[0] + r21 * j[1] + r22 * j[2]);
  for (let i = 0; i < 12; i += 4) {
    const a0 = a[i], a1 = a[i + 1], a2 = a[i + 2], a3 = a[i + 3];
    out[i] = a0 * r00 + a1 * r10 + a2 * r20; out[i + 1] = a0 * r01 + a1 * r11 + a2 * r21; out[i + 2] = a0 * r02 + a1 * r12 + a2 * r22; out[i + 3] = a0 * tx + a1 * ty + a2 * tz + a3;
  }
  return out;
}
const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
const side = (j, s) => { SIDE[0] = j[0]; SIDE[1] = j[1]; SIDE[2] = j[2] * s; return SIDE; }, SIDE = [0, 0, 0];

// One person's body language, kept between frames.
export class Puppet {
  constructor(h) {
    let s = 7; for (const ch of String(h.id)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
    this.seed = ((s * 2654435761) >>> 0) / 4294967296; this.frame = frameOf(h.kind); this.kind = h.kind;
    this.want = new Float32Array(P.N); this.now = new Float32Array(P.N); this.ease = new Float32Array(P.N); this.left = 0; this.pose = null; this.span = 0.16;
    this.yaw = h.face < 0 ? -PI + 0.42 : -0.42; this.mats = makeMats(); this.swingX = 0; this.swingY = 0; this.gone = 0; this.lift = 0; this.host = 0; this.dark = 0; this.tool = null;
  }

  step(sim, h, dt, t) {
    const pose = POSES[h.pose] ? h.pose : 'stand', o = this.want; o.fill(0);
    if (h.weapon) this.tool = h.weapon;
    const k = 1 - Math.exp(-dt * 9), f = h.face || 1;
    this.swingX += ((h.vx || 0) * f - this.swingX) * k; this.swingY += ((h.vy || 0) - this.swingY) * k;
    this.gone = pose === 'eaten' ? min(1, sim.creature.eating?.k ?? this.gone) : 0;
    this.host += ((h.host && !h.diver ? 1 : 0) - this.host) * (1 - Math.exp(-dt * 5)); this.dark += ((h.alive ? 0 : 1) - this.dark) * (1 - Math.exp(-dt * 1.6));
    POSES[pose](o, h, this, t);
    if (this.tool === 'carbine' && pose !== 'aim' && pose !== 'shoot' && !FREE.has(pose) && h.weapon && pose !== 'dead') { // carried low across the body
      o[P.TOOL] = GUN_LOW; o[P.TX] = 0.10; o[P.TY] = -0.10; o[P.RA] = -0.15 + o[P.RA] * 0.12; o[P.RE] = 1.15; o[P.RO] = 0.22; o[P.LA] = 0.42 + o[P.LA] * 0.1; o[P.LE] = 0.75; o[P.LO] = -0.42;
    } else if (this.tool === 'carbine' && pose !== 'aim' && pose !== 'shoot') { o[P.TOOL] = -1.3; o[P.TY] = -0.05; }
    if (this.kind === 'diver' && (pose === 'stand' || pose === 'walk')) { const b = sin(t * 0.9) * 0.05; o[P.RA] = o[P.RA] * 0.3 + 0.55 + b; o[P.LA] = o[P.LA] * 0.3 + 0.48 - b; o[P.RE] = 0.95; o[P.LE] = 0.85; o[P.RO] = o[P.LO] = 0.24; } // the suit holds the arms before it
    if (h.carry && h.alive && (pose === 'walk' || pose === 'stand')) { o[P.RA] = o[P.LA] = 0.62; o[P.RE] = o[P.LE] = 0.95; o[P.RO] = o[P.LO] = 0.10; o[P.BACK] = 0.10; o[P.TWIST] = 0; o[P.TILT] = 0; }
    this.feel(h, pose, t);
    if (pose !== this.pose) { // keep the difference and let it fade, so that walks stay crisp while poses melt
      const same = (this.pose === 'aim' || this.pose === 'shoot') && (pose === 'aim' || pose === 'shoot');
      if (this.pose && !same) { for (let i = 0; i < P.N; i++) this.ease[i] = this.now[i] - o[i]; this.left = this.span = SNAP[pose] ?? 0.18; }
      this.pose = pose;
    }
    this.left = max(0, this.left - dt); const e = this.left / this.span, w = e * e * (3 - 2 * e);
    for (let i = 0; i < P.N; i++) this.now[i] = o[i] + this.ease[i] * w;
    let goal = f < 0 ? -PI + 0.42 - this.now[P.YAW] : -0.42 + this.now[P.YAW]; if (pose === 'climb') goal = PI / 2;
    if (h.turn > 0) goal += (f < 0 ? 1 : -1) * (PI - 0.84) * min(1, h.turn); // the suit takes its time to come about
    if (pose === 'climb' && this.yaw < -PI / 2) this.yaw += PI * 2; else if (pose !== 'climb' && this.yaw > PI / 2 + 0.6) this.yaw -= PI * 2;
    this.yaw += (goal - this.yaw) * (1 - Math.exp(-dt * 12));
    this.solve(h, pose);
  }

  // What they feel shows on top of what they do. Hosts feel nothing and stand a little too straight.
  feel(h, pose, t) {
    const o = this.want, still = pose === 'stand' || pose === 'talk' || pose === 'work' || pose === 'walk' || pose === 'sit';
    if (h.host && !h.diver) {
      if (still) { o[P.BACK] = 0.05 + o[P.BACK] * 0.2; o[P.NECK] = 0.10; o[P.TILT] = 0.20 + 0.05 * sin(t * 0.8); o[P.LOOK] *= 0.1; o[P.RE] *= 0.3; o[P.LE] *= 0.3; o[P.RA] *= pose === 'walk' ? 0.35 : 0.2; o[P.LA] *= pose === 'walk' ? 0.35 : 0.2; o[P.RO] = o[P.LO] = 0.07; if (pose === 'stand') { o[P.RK] = o[P.LK] = 0; o[P.RH] = o[P.LH] = 0; o[P.ROLL] = 0; } }
      return;
    }
    const f = h.alive ? h.fear || 0 : 0;
    if (f > 0.15 && still && !h.weapon) { o[P.BACK] -= 0.22 * f; o[P.NECK] += 0.12 * f; o[P.RA] += 0.45 * f; o[P.LA] += 0.40 * f; o[P.RE] += 1.0 * f; o[P.LE] += 1.0 * f; o[P.RK] += 0.18 * f; o[P.LK] += 0.18 * f; o[P.RH] += 0.09 * f; o[P.LH] += 0.09 * f; o[P.LOOK] = 0.8 * f * sin(t * 2.3 + this.seed * 20); }
    if (f > 0.4 && pose !== 'dead') { const q = (f - 0.4) * 0.05; for (const i of [P.BACK, P.NECK, P.RA, P.LA, P.RE, P.LE]) o[i] += q * sin(t * 47 + i * 2.1 + this.seed * 50); }
  }

  solve(h, pose) {
    const a = this.now, F = this.frame, m = this.mats, tall = this.tall ?? 1;
    const root = joint(m[15], IDENT, F.pelvis, a[P.PITCH], a[P.ROLL], this.yaw);
    joint(m[B.PELVIS], root, F.pelvis, 0);
    joint(m[B.CHEST], m[B.PELVIS], F.chest, a[P.BACK], 0, a[P.TWIST]);
    joint(m[B.HEAD], m[B.CHEST], F.neck, a[P.NECK], a[P.TILT], a[P.LOOK]);
    for (const s of [1, -1]) {
      const r = s > 0, ua = r ? B.UAR : B.UAL, th = r ? B.THR : B.THL, A = r ? P.RA : P.LA, L = r ? P.RH : P.LH;
      joint(m[ua], m[B.CHEST], side(F.shoulder, s), a[A], -a[A + 1] * s); joint(m[ua + 1], m[ua], side(F.elbow, s), a[A + 2]); joint(m[ua + 2], m[ua + 1], side(F.wrist, s), 0.1);
      joint(m[th], m[B.PELVIS], side(F.hip, s), a[L], -a[L + 1] * s); joint(m[th + 1], m[th], side(F.knee, s), -a[L + 2]); joint(m[th + 2], m[th + 1], side(F.ankle, s), a[L + 3] + (FREE.has(pose) || pose === 'dead' ? 0 : a[L + 2] - a[L]) * 0.75);
    }
    this.placeTool();
    // Put the lowest part of the body on the floor, or hang it from the middle.
    const probe = (b, p, r) => { const q = m[b]; low = min(low, (q[4] * p[0] + q[5] * p[1] + q[6] * p[2] + q[7]) - r); };
    let low = 9; const X = SPOT;
    for (const s of [1, -1]) { const th = s > 0 ? B.THR : B.THL, ua = s > 0 ? B.UAR : B.UAL; X[2] = F.ankle[2] * s; X[1] = 0.05; X[0] = 0.15; probe(th + 2, X, 0.045); X[0] = -0.06; probe(th + 2, X, 0.045); probe(th + 1, side(F.knee, s), 0.07); if (pose !== 'dead') { probe(ua + 1, side(F.elbow, s), 0.055); probe(ua + 2, side(F.wrist, s), 0.05); } probe(ua, side(F.shoulder, s), 0.07); }
    probe(B.PELVIS, F.pelvis, 0.13); X[0] = 0; X[1] = F.neck[1] + 0.15; X[2] = 0; probe(B.HEAD, X, 0.11);
    const free = FREE.has(pose), mid = m[B.PELVIS], my = mid[4] * 0 + mid[5] * F.chest[1] + mid[7], want = free ? (pose === 'climb' ? 0 : h.h * 0.5 / tall - my) : -low + a[P.Y];
    this.lift += (want - this.lift) * (this.placed ? (free ? 0.35 : 0.6) : 1); this.placed = true;
    this.shiftX = a[P.X] * (h.face || 1);
  }

  placeTool() {
    const m = this.mats, a = this.now, tool = this.tool;
    if (tool === 'carbine') { const c = TOOLJ; c[0] = this.frame.tool[0] + a[P.TX]; c[1] = this.frame.tool[1] + a[P.TY]; c[2] = 0.09; shift(m[B.TOOL], joint(TMP, m[B.CHEST], c, a[P.TOOL], 0, 0.10), c); return; }
    const w = this.frame.wrist; TOOLJ[0] = w[0] + 0.02; TOOLJ[1] = w[1] - 0.05; TOOLJ[2] = w[2]; shift(m[B.TOOL], joint(TMP, m[B.HAR], TOOLJ, -PI / 2), TOOLJ);
  }
}
const SPOT = [0, 0, 0], TOOLJ = [0, 0, 0], TMP = new Float32Array(12);
// Tools are modelled around the origin: move them to the grip.
function shift(out, m, c) { for (let i = 0; i < 12; i += 4) { out[i] = m[i]; out[i + 1] = m[i + 1]; out[i + 2] = m[i + 2]; out[i + 3] = m[i] * c[0] + m[i + 1] * c[1] + m[i + 2] * c[2] + m[i + 3]; } }

export const poseNames = Object.keys(POSES);
