import { clamp } from '../dsp/core.js';
import { Bank } from '../bank.js';
import { ramp } from '../mixer.js';
import { Choir } from './choir.js';
import { Pulse } from './pulse.js';
import { COLOURS, SPECIAL, LISTEN } from './harmony.js';

const RATE = 22050;
const LAYERS = {
  low: { job: { type: 'bowed', notes: [38, 38.16, 39.02], T: 7, bright: 0.7 }, loud: -27, rush: 60 },
  high: { job: { type: 'bowed', notes: [74.0, 75.05, 80.2], T: 7, bright: 1.3, body: [[900, 3, 0.7], [1700, 4, 1], [3100, 4, 0.7]] }, loud: -36, rush: 55 },
  deep: { job: { type: 'deep', T: 17, rate: 8000 }, loud: -29, rush: 65 },
};
const DEEP = { trench: 1, moonpool: 0.85, hold: 0.6, weather: 0.35, engine: 0.3, bridge: 0.3, lab: 0.22, quarters: 0.12 };
const GHOST = [{ seed: 0.31, hue: 0.17, who: 'ghost a' }, { seed: 0.62, hue: 0.8, who: 'ghost b' }, { seed: 0.47, hue: 0.4, who: 'ghost c' }, { seed: 0.13, hue: 0.6, who: 'ghost d' }, { seed: 0.81, hue: 0.2, who: 'ghost e' }, { seed: 0.93, hue: 0.9, who: 'ghost f' }, { seed: 0.21, hue: 0.5, who: 'ghost g' }, { seed: 0.71, hue: 0.7, who: 'ghost h' }, { seed: 0.55, hue: 0.1, who: 'ghost i' }, { seed: 0.05, hue: 0.3, who: 'ghost j' }, { seed: 0.38, hue: 0.95, who: 'ghost k' }, { seed: 0.88, hue: 0.65, who: 'ghost l' }];

// The composer. Decides when there is music at all, which chord it is, and how many mouths are open.
export class Score {
  constructor(ctx, mixer, bank, player) {
    this.ctx = ctx; this.mixer = mixer; this.bank = bank; this.player = player; this.choir = new Choir(ctx, mixer, bank); this.pulse = new Pulse(ctx, player);
    this.layers = {}; this.theme = 'lab'; this.special = null; this.quietUntil = 0; this.chordEnds = 0; this.step = -1; this.section = { on: true, until: 0 }; this.nextTune = 0; this.newcomer = 0; this.tick = 0;
  }
  load() { this.choir.load(); for (const [k, l] of Object.entries(LAYERS)) this.bank.ask({ key: 'layer-' + k, rate: RATE, group: 'music', ...l.job }, l.rush); }
  setLevel(theme) {
    const now = this.ctx.currentTime; this.theme = theme; this.special = null; this.leaving = null; this.step = -1; this.chordEnds = 0; this.section = { on: true, until: now + 45 }; this.nextTune = now + 24 + Math.random() * 12; this.quietUntil = Math.max(this.quietUntil, now + 1.5);
    this.choir.hushAll(0.5); this.floor = null; this.dive = theme === 'trench'; this.ghosts = 0; this.cracks = 0; this.quietAt = 0; this.lonely = 0;
  }
  get colour() { return this.special ? SPECIAL[this.special.name] : COLOURS[this.theme] || COLOURS.lab; }

  // At the moments that matter most the ship keeps quiet.
  get solemn() { return ['home', 'choice', 'take', 'release'].includes(this.special?.name); }

  // Nobody sings before `seconds` have passed.
  quiet(seconds, cut = 0.25) { const now = this.ctx.currentTime; this.quietUntil = Math.max(this.quietUntil, now + seconds); this.choir.hushAll(cut); this.choir.wakeAfter(this.quietUntil); this.chordEnds = now + seconds; }

  cue(name) {
    const now = this.ctx.currentTime, go = (special, seconds) => { this.special = { name: special, until: now + seconds }; this.step = -1; this.chordEnds = 0; this.section = { on: true, until: now + seconds }; };
    switch (name) {
      case 'stop': case 'silence': this.special = null; this.quiet(9, 0.15); this.pulse.halt(now, 9); break;
      case 'listen': this.quiet(LISTEN, 0.8); break;
      case 'dread': go('dread', 28); break;
      case 'home': go('home', 40); this.choir.tune(now, { notes: 6, delay: 2, stretch: 1.1, gain: 1.7 }); this.nextTune = now + 90; break;
      case 'choice': go('choice', 600); this.choir.dropLead(1); break;
      case 'ending_take': go('take', 600); this.leaving = null; this.choir.tune(now, { notes: 6, delay: 1, stretch: 1.15, gain: 1.9, last: 50 }); this.nextTune = now + 40; break;
      case 'ending_release': go('release', 600); this.leaving = { next: now + 3, left: null }; this.nextTune = Infinity; break;
      case 'title': go('title', 36000); this.nextTune = now + 7; break;
      // The names the levels use for their own moments.
      case 'fight': this.floor = { level: 0.5, until: now + 25 }; break;
      case 'boss': this.floor = { level: 0.66, until: now + 400 }; break;
      case 'flood': go('dread', 30); this.floor = { level: 0.35, until: now + 20 }; break;
      case 'breath': case 'quiet': this.floor = null; this.special = null; this.quiet(name === 'quiet' ? 5 : 3.5, 0.9); this.lonely = now + 35; break;
      case 'choir': case 'pool': go('pool', name === 'choir' ? 90 : 45); break;
      case 'dive.wreck': this.ghosts = 0; go('dread', 40); break;
      case 'dive.lights': this.special = null; this.ghosts = 3; this.chordEnds = 0; this.choir.tune(now, { notes: 4, up: -12, delay: 3, gain: 0.7, kind: 'hum', stretch: 1.3 }); break;
      case 'dive.dark': this.ghosts = 0; this.quiet(4, 0.1); this.after = { t: now + 5, cue: 'dread' }; break;
      case 'dive.wall': this.special = null; this.ghosts = 12; this.chordEnds = 0; this.choir.tune(now, { notes: 4, delay: 6, gain: 1.5, stretch: 1.4 }); this.section = { on: true, until: now + 200 }; break;
      default: this.floor = null; this.special = null; this.leaving = null; this.chordEnds = Math.min(this.chordEnds, now + 2); if (COLOURS[name]) this.theme = name; else if (name === 'storm') this.theme = 'weather';
    }
  }
  engineStopped() { const now = this.ctx.currentTime; this.special = null; this.quiet(15, 0.2); this.pulse.halt(now, 15); this.nextTune = now + 15.5; this.lonely = now + 45; this.section = { on: true, until: now + 70 }; }

  frame(sim, mood, engine, dt) {
    const now = this.ctx.currentTime; if ((this.tick += dt) < 0.045) return; const step = this.tick; this.tick = 0;
    if (this.special && now > this.special.until) { this.special = null; this.chordEnds = 0; }
    if (this.after && now > this.after.t) { const c = this.after.cue; this.after = null; this.cue(c); }
    if (this.floor) { if (now > this.floor.until) this.floor = null; else mood = { ...mood, fight: Math.max(mood.fight, this.floor.level) }; }
    this.members(sim, now);
    const feel = this.feel(mood, now, step), turned = this.pulse.run(now, { engine, theme: this.theme, fight: feel.silent || this.special?.name === 'choice' ? 0 : mood.fight, silent: feel.silent });
    if (now >= this.chordEnds && (turned || !engine)) this.nextChord(mood, now);
    this.choir.step(now, feel);
    this.choir.stepHosts((sim.humans || []).filter((h) => h.host && h.alive && !h.diver), (x, y) => this.player.where(x, y), now, feel);
    this.remember(sim, mood, now, feel);
    this.layer('low', feel.silent ? 0 : clamp(mood.fight * 1.25 - 0.18, 0, 1) + (this.special?.name === 'dread' ? 0.6 : 0), mood.fight > 0.2 ? 0.5 : 2.2);
    this.layer('high', feel.silent ? 0 : Math.max(mood.stalk * 0.8, mood.fight > 0.7 ? 0.7 : 0, this.special?.name === 'dread' ? 0.9 : 0), 1.6);
    this.layer('deep', feel.silent ? 0 : (DEEP[this.theme] ?? 0.2) * (this.special?.name === 'take' ? 1.6 : 1) * (0.35 + 0.65 * this.swell) * (1 - mood.stalk * 0.5), 3);
  }

  // The body decides who sings. At the title, and at the end, there are always voices.
  members(sim, now) {
    let lights = this.dive ? [] : sim.creature?.lights || [], ghosts = Math.max({ title: 4, take: 12, pool: 8, home: 5 }[this.special?.name] || 0, this.ghosts || 0);
    if (this.leaving) {
      const l = this.leaving; if (l.left === null) l.left = [...lights, ...GHOST].slice(0, Math.max(5, lights.length)); lights = l.left; ghosts = 0;
      if (now > l.next && l.left.length > 1) { l.left = l.left.slice(0, -1); l.next = now + 2.6 + Math.random() * 1.4; if (l.left.length === 1) { this.choir.tune(now, { notes: 6, delay: 4, stretch: 1.3, kind: 'hum', gain: 1.5 }); this.quietAt = now + 26; } }
      if (this.quietAt && now > this.quietAt) { this.quietAt = 0; this.quiet(60, 1.2); }
    }
    if (ghosts > lights.length) lights = [...lights, ...GHOST.slice(0, ghosts - lights.length)];
    if (lights.length === this.choir.singers.length && lights.every((l, i) => this.known?.[i] === l.seed)) return;
    this.known = lights.map((l) => l.seed);
    const gone = this.choir.match(lights, now, this.newcomer > now ? this.newcomer - now : 0); this.lead();
    for (const s of gone.slice(0, this.cracks)) this.breakVoice(s);
    this.cracks = 0;
  }
  // A light went out: that singer's note splits and stops.
  crack(size = 1) { this.cracks = (this.cracks || 0) + 1; this.crackSize = size; }
  breakVoice(s) { this.player.play('light_lose', { strip: 'music', gain: this.crackSize || 1, rate: clamp(Math.pow(2, ((s.note || 57) - 57) / 12), 0.42, 2.2), pan: s.pan.pan?.value || 0, wet: 0.45, prio: 6 }); }
  // Bends a pitched effect recorded at `hz` onto a note of the present chord, so that small things ring in tune.
  noteRate(hz) { const t = this.choir.tones || [2, 9], pc = t[Math.floor(Math.random() * t.length)], from = 69 + 12 * Math.log2(hz / 440); let d = (pc - Math.round(from)) % 12; if (d > 6) d -= 12; if (d < -6) d += 12; return Math.pow(2, d / 12); }
  // Some lines have music of their own: against the hull, the rest of the colony answers.
  told(key) { if (key === 'hold.hull' || key === 'hands.home') this.choir.tune(this.ctx.currentTime, { answer: true, up: -12, delay: 5, gain: 1.6 }); }
  // Somebody was swallowed: their note comes in after the silence.
  welcome(seconds) { this.newcomer = this.ctx.currentTime + seconds; }

  feel(mood, now, dt) {
    if (now > this.section.until) { const on = !this.section.on; this.section = { on, until: now + (on ? 45 + Math.random() * 35 : 12 + Math.random() * 10) }; }
    const goal = this.section.on ? 1 : 0; this.swell = (this.swell ?? 0) + (goal - (this.swell ?? 0)) * (1 - Math.exp(-dt * 0.35));
    const s = this.special?.name, n = this.choir.singers.length, fight = this.dive ? 0 : mood.fight, tide = 0.5 + 0.5 * Math.sin(now * 0.27) * Math.sin(now * 0.113 + 1), base = 0.12 + 0.68 * this.swell * (0.45 + 0.55 * tide); // the crowd thins out and gathers again
    let density = Math.max(base * (1 - mood.stalk * 0.75), fight > 0.25 ? 0.5 + fight * 0.5 : 0, mood.release * 0.95);
    if (s) density = { dread: 0.6, home: 0.95, choice: 0.7, take: 1, release: 1, title: 0.8, pool: 1 }[s] ?? density;
    if (now < (this.lonely || 0)) density = 0.01 + 1 / Math.max(1, n);
    return { density, open: s === 'take' || s === 'home' ? 1 : clamp((n - 2) / 9 + fight * 0.4 + mood.release * 0.4, 0, 1), gain: (1 - mood.stalk * 0.3) * (1 + fight * 0.2 + mood.release * 0.15) * (s === 'take' ? 1.4 : 1), silent: now < this.quietUntil };
  }
  nextChord(mood, now) {
    const c = this.colour, road = mood.fight > 0.45 && !this.special ? c.tense : c.calm; this.step = (this.step + 1) % road.length; if (Math.random() < 0.15 && road.length > 2) this.step = (this.step + 1) % road.length;
    this.choir.chord(c, road[this.step], now, mood.fight > 0.4 ? 0.7 : 1.8); this.chordEnds = now + c.pace * (0.6 + Math.random() * 0.35) * (mood.fight > 0.45 ? 0.6 : 1);
  }
  lead() { if (this.choir.tones) this.choir.chord(this.choir.colour, this.choir.tones, this.ctx.currentTime); }

  // Now and then a voice tries to remember the way home. The more people it knows, the further it gets.
  remember(sim, mood, now, feel) {
    if (now < this.nextTune || feel.silent || !this.choir.singers.length || mood.fight > 0.2 || mood.stalk > 0.4) return;
    const eaten = sim.stats?.eaten || 0, notes = this.special?.name === 'take' ? 6 : this.special?.name === 'title' ? 4 : eaten < 1 ? 2 : eaten < 3 ? 3 : 4, home = this.colour.calm[0];
    this.step = 0; this.choir.chord(this.colour, home, now); this.chordEnds = now + 11;
    const lasts = this.choir.tune(now, { notes, delay: 1.5, up: this.choir.singers.length < 3 ? 0 : [0, 0, 12][Math.floor(Math.random() * 3)], kind: this.choir.singers.length < 3 ? 'hum' : 'open', gain: this.choir.singers.length < 3 ? 1 : 1.35, stretch: 1 + Math.random() * 0.3, last: this.special?.name === 'take' ? 50 : null });
    // With the whole call sung, everybody stops and listens for an answer. None comes.
    if (notes === 4 && !this.special) this.after = { t: now + lasts - 0.3, cue: 'listen' };
    this.nextTune = now + 65 + Math.random() * 45;
  }

  layer(name, gain, time) {
    let l = this.layers[name];
    if (!l) {
      if (gain < 0.02) return; const s = this.bank.sounds.get('layer-' + name); if (!s) return;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), send = this.ctx.createGain(); src.buffer = s.buffer; src.loop = true; g.gain.value = 0; send.gain.value = 0.3; src.connect(g); g.connect(this.mixer.strip('music')); g.connect(send); send.connect(this.mixer.send('music')); src.start(0, Math.random() * 5);
      l = this.layers[name] = { src, g, nodes: [src, g, send], unit: Bank.gain(s, LAYERS[name].loud), last: -1, idle: 0 };
    }
    if (Math.abs(gain - l.last) > 0.015) { l.last = gain; ramp(this.ctx, l.g.gain, gain * l.unit, time); }
    if (l.src.playbackRate && this.bend !== l.bend) { l.bend = this.bend; ramp(this.ctx, l.src.playbackRate, this.bend || 1, 0.4); }
    l.idle = gain < 0.02 ? l.idle + 0.05 : 0;
    if (l.idle > 12) { l.src.stop(); l.src.onended = () => l.nodes.forEach((n) => n.disconnect()); delete this.layers[name]; }
  }
  // Everything leans slightly flat while the player looks out through someone else's eyes.
  lean(bend) { if (Math.abs(bend - (this.bend || 1)) < 0.0005) return; this.bend = bend; this.choir.bend = bend; for (const v of this.choir.held) if (!v.over) this.choir.steer(v, v.note, 0.4); }
}
