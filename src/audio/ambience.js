import { Bank } from './bank.js';
import { ramp } from './mixer.js';

const RATE = 22050, BED = { lab: -40, quarters: -42, engine: -31, engine_dead: -47, hold: -39, weather: -30, bridge: -37, moonpool: -38, trench: -38 };
const DARK = new Set(['quarters', 'hold', 'moonpool', 'trench', 'engine_dead']); // nothing up there to keep
// What the ship says when nobody asks: [sound, average seconds between, gain, low-pass, share of echo].
const SAYS = {
  lab: [['drip', 7, 0.8, 0, 0.6], ['pipe_tick', 19, 0.7, 3000, 0.5], ['hull_groan', 38, 0.5, 500, 0.5], ['lamp_flicker', 26, 0.4, 0, 0.3]],
  quarters: [['creak_wood', 16, 0.7, 2200, 0.3], ['pipe_tick', 24, 0.7, 2200, 0.4], ['hull_groan', 45, 0.45, 420, 0.4], ['hull_knock', 33, 0.6, 700, 0.4], ['tune', 62, 1, 1500, 0.35]],
  engine: [['pipe_tick', 11, 1, 3500, 0.4], ['steam', 17, 0.35, 2600, 0.5], ['hull_knock', 21, 0.9, 900, 0.4], ['chain', 34, 0.7, 2600, 0.5]],
  engine_dead: [['pipe_tick', 5, 0.9, 3000, 0.7], ['drip', 8, 0.9, 0, 0.8], ['hull_groan', 24, 0.8, 600, 0.7], ['hull_knock', 30, 0.7, 600, 0.7]],
  hold: [['drip', 4.5, 1, 0, 1], ['hull_groan', 22, 0.9, 700, 0.8], ['hull_knock', 19, 1, 700, 0.8], ['chain', 28, 0.8, 2500, 0.9], ['splash_small', 24, 0.3, 1500, 1]],
  weather: [['chain', 9, 1, 0, 0.3], ['buoy_bell', 27, 0.9, 1800, 0.5], ['hull_groan', 26, 0.7, 700, 0.4], ['splash_big', 12, 0.35, 1100, 0.4], ['thunder', 31, 0.35, 700, 0.3]],
  bridge: [['creak_wood', 13, 0.8, 0, 0.2], ['hull_groan', 36, 0.5, 450, 0.4], ['thunder', 40, 0.22, 420, 0.3], ['lamp_flicker', 30, 0.35, 0, 0.2]],
  moonpool: [['drip', 6, 0.9, 0, 1], ['hull_groan', 18, 1, 600, 1], ['splash_small', 14, 0.35, 1600, 1], ['chain', 26, 0.7, 2200, 1]],
  trench: [['hull_groan', 20, 0.8, 350, 1], ['hull_knock', 26, 0.8, 380, 1]],
};

// The place itself: one bed of room tone and a few rare, well-spaced sounds.
export class Ambience {
  constructor(ctx, mixer, bank, player) { this.ctx = ctx; this.mixer = mixer; this.bank = bank; this.player = player; this.beds = new Map(); this.theme = null; this.due = new Map(); this.quietUntil = 0; this.level = 1; }
  setLevel(theme) {
    this.theme = theme; this.bank.forgetGroup('bed', (k) => k.startsWith('bed-' + theme)); this.due.clear();
    const rush = 98; this.request(theme, rush); if (theme === 'engine') this.request('engine_dead', 40); if (theme === 'quarters') this.bank.ask({ key: 'bed-quarters-tune', type: 'tune', rate: RATE, group: 'bed' }, 30);
  }
  request(theme, rush) { return this.bank.ask({ key: 'bed-' + theme, type: 'bed', theme, T: 10, rate: DARK.has(theme) ? 16000 : RATE, group: 'bed' }, rush); }
  silence(seconds) { this.quietUntil = this.ctx.currentTime + seconds; }

  frame(engine, dt, { paused = false, stalk = 0, still = false } = {}) {
    if (!this.theme) return;
    const now = this.ctx.currentTime, quiet = now < this.quietUntil, place = this.theme === 'engine' && !engine ? 'engine_dead' : this.theme;
    this.bed(place, quiet ? 0 : paused ? 0.45 : 1);
    if (quiet || paused || still) return;
    for (const [name, every, gain, cut, wet] of SAYS[place] || SAYS.lab) {
      if (!this.due.has(name)) this.due.set(name, now + every * (0.25 + Math.random()));
      if (now < this.due.get(name)) continue;
      this.due.set(name, now + every * (0.45 + Math.random() * 1.1) * (1 + stalk * 0.6));
      if (name === 'tune') this.tune(gain, cut, wet); else this.player.play(name, { strip: 'ambience', gain: gain * (0.45 + Math.random() * 0.55), rate: 0.82 + Math.random() * 0.36, pan: Math.random() * 1.7 - 0.85, cut, wet, prio: 0 });
    }
  }
  // Somebody left a radio on. If the level has one, the tune comes from there.
  tune(gain, cut, wet) {
    const sound = this.bank.sounds.get('bed-quarters-tune'), set = this.player.sim?.devices?.find((d) => d.type === 'radio'); if (!sound) return;
    this.player.play('tune', { sound, loud: -36, gain, cut, wet, strip: 'ambience', prio: 1, ...(set ? { x: set.x, y: set.y, reach: 1.6, wall: 900 } : { pan: -0.6 }) });
  }
  bed(place, level) {
    for (const [k, b] of this.beds) if (k !== place && !b.leaving) { b.leaving = true; ramp(this.ctx, b.g.gain, 0, 0.7); b.src.stop(this.ctx.currentTime + 5); this.beds.delete(k); }
    let b = this.beds.get(place);
    if (!b) {
      const s = this.bank.sounds.get('bed-' + place) || this.request(place, 98); if (!s) return;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = s.buffer; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(this.mixer.strip('ambience')); src.start(0, Math.random() * 8); src.onended = () => { src.disconnect(); g.disconnect(); };
      b = { src, g, unit: Bank.gain(s, BED[place] ?? -40), level: -1 }; this.beds.set(place, b);
    }
    if (b.level !== level) { ramp(this.ctx, b.g.gain, level * b.unit, level > b.level && b.level === 0 ? 4 : 0.8); b.level = level; }
  }
  // The new level fades in from nothing.
  leave() { for (const b of this.beds.values()) { ramp(this.ctx, b.g.gain, 0, 0.15); b.src.stop(this.ctx.currentTime + 1.2); } this.beds.clear(); }
}
