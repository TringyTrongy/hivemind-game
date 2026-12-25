import { clamp, semis, db } from '../dsp/core.js';
import { Bank } from '../bank.js';
import { pitchClass } from '../people.js';
import { SEATS, HOME, ANSWER, SCALE, cents, pcOf, voiceLead } from './harmony.js';

const RATE = 22050, T = 5, PANS = [-0.7, -0.35, 0, 0.35, 0.7], PLACE = [2, 1, 3, 0, 4, 2, 3, 1, 4, 0, 2, 3];
const LOOPS = [['hum', 45], ['hum', 52], ['hum', 59], ['hum', 66], ['open', 40], ['open', 47], ['open', 54], ['open', 61], ['open', 68], ['open', 75], ['worn', 47], ['worn', 57]];
const keyOf = (kind, midi) => `singer-${kind}-${midi}`;

// The colony's voices. One singer per light, breathing in their own time, stepping slowly from chord to chord.
export class Choir {
  constructor(ctx, mixer, bank) {
    this.ctx = ctx; this.bank = bank; this.singers = []; this.hosts = new Map(); this.bend = 1; this.lead = null; this.held = [];
    this.pans = PANS.map((p) => this.side(p, mixer, 0.55));
    this.mixer = mixer;
  }
  side(p, mixer, wet) {
    const inp = this.ctx.createGain(), send = this.ctx.createGain(); let out = inp;
    if (this.ctx.createStereoPanner) { out = this.ctx.createStereoPanner(); out.pan.value = p; inp.connect(out); }
    send.gain.value = wet; out.connect(mixer.strip('music')); out.connect(send); send.connect(mixer.send('music'));
    return { in: inp, pan: out.pan || null, nodes: [inp, out, send] };
  }
  load() { LOOPS.forEach(([kind, midi], i) => this.bank.ask({ key: keyOf(kind, midi), type: 'singer', rate: RATE, kind, midi, T, group: 'music' }, kind === 'hum' ? 95 - i : 70 - i)); }
  loopFor(kind, note) {
    let best = null, bd = 99; for (const [k, m] of LOOPS) { const d = Math.abs(m - note), s = k === kind && d < bd ? this.bank.sounds.get(keyOf(k, m)) : null; if (s) { bd = d; best = { s, m }; } }
    return best;
  }

  // Keeps one singer per light. `delay` holds a newcomer back, so that a swallowed person is first missed and then heard.
  match(lights, now, delay = 0) {
    const keep = new Set();
    lights.forEach((l, i) => {
      const id = l.seed ?? i; keep.add(id); if (this.singers.some((s) => s.id === id)) return;
      const seat = SEATS.find((q) => !this.singers.some((s) => s.seat === q)) || SEATS[i % SEATS.length], slot = SEATS.indexOf(seat);
      this.singers.push({ id, seat, lo: seat[0], hi: seat[1], home: l.who ? pitchClass(l.who) : Math.floor((l.hue ?? 0.5) * 12) % 12, note: 0, next: 0, slot, pan: this.pans[PLACE[slot % PLACE.length]], flaw: ((l.seed ?? 0.5) - 0.5) * 9, wake: now + delay + (delay ? 0 : Math.random() * 3), fresh: delay > 0, voice: null, end: 0 });
    });
    const gone = this.singers.filter((s) => !keep.has(s.id));
    this.singers = this.singers.filter((s) => keep.has(s.id)).sort((a, b) => a.slot - b.slot);
    for (const s of gone) this.hush(s, 0.05);
    return gone;
  }
  chord(colour, chord, now, spread = 1.6) {
    this.colour = colour; this.tones = chord;
    voiceLead(this.singers, chord);
    for (const s of this.singers) { if (!s.note) s.note = s.next; s.move = now + Math.random() * spread; }
    this.sighAt = now + spread + 1.5;
  }
  pitch(note, flaw = 0) { return note + (this.colour ? cents(this.colour, this.tones[0], pcOf(note)) / 100 : 0) + flaw / 100; }

  // Starts a note on a looped singer and returns what is needed to steer it.
  sing(note, { kind, gain, side, attack = 0.8, flaw = 0 }) {
    const l = this.loopFor(kind, note) || this.loopFor(kind === 'hum' ? 'open' : 'hum', note); if (!l) return null;
    const ctx = this.ctx, src = ctx.createBufferSource(), g = ctx.createGain(), now = ctx.currentTime, unit = Bank.gain(l.s, -30.5);
    src.buffer = l.s.buffer; src.loop = true; const base = l.m;
    src.playbackRate.value = semis(this.pitch(note, flaw) - base) * this.bend;
    g.gain.setValueAtTime(0, now); g.gain.setTargetAtTime(gain * unit, now, attack); src.connect(g); g.connect(side.in); src.start(now, Math.random() * T);
    const v = { src, g, base, unit, flaw, note, live: true }; this.held.push(v);
    src.onended = () => { v.live = false; src.disconnect(); g.disconnect(); this.held = this.held.filter((q) => q !== v); };
    return v;
  }
  steer(v, note, time) { v.note = note; v.src.playbackRate.setTargetAtTime(semis(this.pitch(note, v.flaw) - v.base) * this.bend, this.ctx.currentTime, time); }
  level(v, gain, time) { const now = this.ctx.currentTime; v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(gain * v.unit, now, time); }
  let(v, time) { if (!v || v.over) return; v.over = true; const now = this.ctx.currentTime; v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, time); try { v.src.stop(now + time * 7); } catch { /* already over */ } }
  hush(s, time = 0.5) { this.let(s.voice, time); s.voice = null; }
  // After a silence they come back one at a time.
  wakeAfter(t) { [...this.singers].sort(() => Math.random() - 0.5).forEach((s, i) => { s.wake = t + i * (0.7 + Math.random() * 0.9); }); }
  hushAll(time) { for (const s of this.singers) { this.hush(s, time); s.wake = this.ctx.currentTime + time * 3 + Math.random() * 4; } for (const h of this.hosts.values()) this.let(h.voice, time); this.dropLead(time); }

  // now: seconds. feel: { density 0..1, open 0..1 (mouths), gain, silent }
  step(now, feel) {
    const n = this.singers.length, each = db(-10 * Math.log10(Math.max(1, n)) * 0.35) * feel.gain, allowed = feel.silent ? 0 : Math.max(feel.density > 0.02 ? 1 : 0, Math.round(n * feel.density));
    let singing = this.singers.filter((s) => s.voice).length;
    for (const s of this.singers) {
      if (s.voice) {
        if (s.next !== s.note && now > s.move) { s.note = s.next; this.steer(s.voice, s.note, 0.1 + Math.random() * 0.14); }
        if (now > s.end || (feel.silent && !s.fresh)) { this.hush(s, feel.silent ? 0.25 : 0.55); s.fresh = false; s.wake = now + this.pause(n, feel); singing--; }
        else { const arc = each * (0.55 + 0.65 * Math.sin(Math.PI * clamp((now - s.from) / (s.end - s.from), 0, 1))); if (Math.abs((s.level || 0) - arc) > arc * 0.09) { s.level = arc; this.level(s.voice, arc * (s.fresh ? 2 : 1), 0.45); } } // every phrase swells and sinks
        continue;
      }
      if (now < s.wake || (!s.fresh && (feel.silent || singing >= allowed))) continue;
      s.note = s.next || s.note || 62; s.level = each * 0.6;
      const kind = feel.open > (s.slot % 4) * 0.22 + 0.1 || s.fresh ? 'open' : 'hum';
      s.voice = this.sing(s.note, { kind, gain: each * (s.fresh ? 2 : 0.6), side: s.pan, attack: s.fresh ? 0.35 : 0.7 + Math.random() * 0.6, flaw: s.flaw });
      s.from = now; s.end = now + (s.fresh ? 6 : 5 + Math.random() * 6); singing++;
    }
    this.sigh(now, feel); this.stepLead(now, feel);
  }
  // Every few seconds one voice leans on the note above or below its own and then gives way. This is where the ache is.
  sigh(now, feel) {
    if (now < (this.sighAt || 0) || this.colour?.natural) return; this.sighAt = now + 2.2 + Math.random() * 4.5;
    const free = this.singers.filter((s) => s.voice && s.note === s.next && now - s.from > 1.6 && s.end - now > 3.2); if (!free.length || feel.silent) return;
    const s = free[Math.floor(Math.random() * free.length)], up = Math.random() < 0.7; let n = s.note + (up ? 1 : -1); while (!SCALE.includes(pcOf(n))) n += up ? 1 : -1;
    s.note = n; s.move = now + 1.1 + Math.random() * 1.3; this.steer(s.voice, n, 0.09); this.level(s.voice, (s.level || 1) * 1.15, 0.2);
  }
  // A lone voice rests a good while. In a crowd somebody is always singing.
  pause(n, feel) { const alone = 1 / Math.sqrt(n); return (0.8 + Math.random() * 2.2 + alone * (2.5 + Math.random() * 4)) * (1.4 - feel.density * 0.7); }

  // Minds being worn sing too, in a throat that is not used to it, from wherever they stand.
  stepHosts(hosts, where, now, feel) {
    const seen = new Set();
    hosts.slice(0, 6).forEach((h, i) => {
      seen.add(h.id); let s = this.hosts.get(h.id);
      if (!s) { s = { pan: this.side(0, this.mixer, 0.35), home: pitchClass(h.name || h.id), wake: now + 0.9, voice: null, end: 0, i }; this.hosts.set(h.id, s); }
      const tones = this.tones || [2, 9], at = where(h.x, h.y - 1.5); let pc = tones.reduce((a, b) => (gap(b, s.home) < gap(a, s.home) ? b : a), tones[0]);
      if (hosts.length > 2 && i) pc = tones[i % tones.length];
      const note = 45 + ((pc - 45 % 12 + 12) % 12) + (i % 3 === 2 ? 12 : 0);
      if (s.pan.pan) s.pan.pan.setTargetAtTime(at.pan, now, 0.15);
      const gain = 0.85 * feel.gain * clamp(0.35 + at.near, 0, 1) / Math.pow(hosts.length, 0.35);
      if (s.voice) { if (s.voice.note !== note) this.steer(s.voice, note, 0.22); if (now > s.end || feel.silent) { this.let(s.voice, 0.5); s.voice = null; s.wake = now + 1.2 + Math.random() * 2.5; } else if (Math.abs((s.level || 0) - gain) > gain * 0.15) { s.level = gain; this.level(s.voice, gain, 0.3); } }
      else if (now > s.wake && !feel.silent) { s.level = gain; s.voice = this.sing(note, { kind: 'worn', gain, side: s.pan, attack: 0.7, flaw: -6 + i * 4 }); s.end = now + 7 + Math.random() * 6; }
    });
    for (const [id, s] of this.hosts) if (!seen.has(id)) { this.let(s.voice, 0.12); this.hosts.delete(id); setTimeout(() => s.pan.nodes.forEach((n) => n.disconnect()), 1500); }
  }

  // One voice steps forward with the tune, or with as much of it as the colony can remember.
  tune(now, { notes = 2, stretch = 1, up = 0, kind = 'open', gain = 1.5, last = null, delay = 0, answer = false } = {}) {
    this.dropLead(0.4); let t = now + delay; const list = (answer ? ANSWER : HOME.slice(0, notes)).map(([m, d], i) => { const e = { t, note: (last !== null && i === notes - 1 ? last : m) + up, d: d * stretch }; t += e.d; return e; });
    this.lead = { list, end: t + 0.4, kind, gain, i: -1, voice: null }; return t - now;
  }
  stepLead(now, feel) {
    const l = this.lead; if (!l) return;
    const e = l.list[l.i + 1];
    if (e && now >= e.t) { l.i++; const g = l.gain * feel.gain * (l.i === 0 ? 0.8 : 1); if (!l.voice) l.voice = this.sing(e.note, { kind: l.kind, gain: g, side: this.pans[2], attack: 0.35 }); else { this.steer(l.voice, e.note, 0.075); this.level(l.voice, g * (l.i % 2 ? 1 : 0.85), 0.3); } }
    if (now > l.end) this.dropLead(l.list.length > 5 ? 1.2 : 0.6);
  }
  dropLead(time) { if (this.lead) { this.let(this.lead.voice, time); this.lead = null; } }
}
const gap = (a, b) => Math.min((a - b + 12) % 12, (b - a + 12) % 12);
