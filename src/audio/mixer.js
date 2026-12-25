import { clamp } from './dsp/core.js';

// The desk. Four strips (fx, voices, ambience, music) and `near`, the sounds inside a head, which nothing muffles.
//   fx + voices + ambience + echo -> world -> water (low-pass) -+
//   music -> musicWater -> duck -------------------------------+-> limiter -> soft clip -> out
//   near -------------------------------------------------------+
export class Mixer {
  constructor(ctx) {
    this.ctx = ctx; this.levels = { master: 0.9, music: 0.8, effects: 0.9, voices: 0.9 };
    const g = (v = 1, to = null) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    this.clip = ctx.createWaveShaper(); this.clip.curve = softCurve(); this.clip.connect(ctx.destination);
    this.master = g(1, this.clip);
    this.limiter = ctx.createDynamicsCompressor(); const l = this.limiter;
    l.threshold.value = -10; l.knee.value = 8; l.ratio.value = 12; l.attack.value = 0.002; l.release.value = 0.16;
    this.trim = g(0.8, this.master); l.connect(this.trim); // the compressor adds make-up gain by itself; this takes it off again
    this.sum = g(1, l);
    this.world = g(); this.water = filter(ctx, 20000); this.world.connect(this.water); this.water.connect(this.sum);
    this.fx = g(1, this.world); this.voices = g(1, this.world); this.ambience = g(1); this.hushAmb = g(1, this.world); this.ambience.connect(this.hushAmb);
    this.musicDuck = g(1, this.sum); this.musicWater = filter(ctx, 20000); this.musicWater.connect(this.musicDuck); this.music = g(1, this.musicWater);
    this.near = g(1, this.sum);
    this.echo = ctx.createConvolver(); this.echo.normalize = false; this.echoOut = g(0.5, this.world); this.echo.connect(this.echoOut);
    this.sendFx = g(1, this.echo); this.sendVoices = g(1, this.echo); this.sendMusic = g(1);
    // The choir has the same room, but its echo ducks and drowns with the music and not with the world.
    this.musicEcho = ctx.createConvolver(); this.musicEcho.normalize = false; this.musicEchoOut = g(0.5, this.musicWater); this.sendMusic.connect(this.musicEcho); this.musicEcho.connect(this.musicEchoOut);
    this.apply(0);
  }
  strip(name) { return this[name] || this.fx; }
  send(name) { return name === 'voices' ? this.sendVoices : name === 'music' ? this.sendMusic : this.sendFx; }

  set(name, v) { const kind = { sfx: 'effects', fx: 'effects', voice: 'voices' }[name] || name; const to = clamp(+v || 0, 0, 1); if (kind in this.levels && this.levels[kind] !== to) { this.levels[kind] = to; this.apply(0.05); } }
  apply(time) {
    const v = this.levels, curve = (x) => Math.pow(x, 1.6) / Math.pow(kindMax, 1.6), kindMax = 0.9, to = (n, x) => ramp(this.ctx, n.gain, x, time);
    to(this.master, curve(v.master)); to(this.fx, curve(v.effects)); to(this.ambience, curve(v.effects)); to(this.near, curve(v.effects)); to(this.voices, curve(v.voices));
    to(this.sendFx, curve(v.effects)); to(this.sendVoices, curve(v.voices));
    const m = Math.pow(v.music / 0.8, 1.6); to(this.music, m); to(this.sendMusic, m);
  }

  // Swaps the room. Called while the world is faded down, so the jump is not heard.
  setRoom(sound) { try { this.echo.buffer = sound.buffer; this.musicEcho.buffer = sound.buffer; } catch { /* keeps the old room */ } }

  // Pushes the music aside for something big. depth 0..1 is what is left of it.
  duck(depth, hold = 0.1, release = 0.6, attack = 0.02) { this.push(this.musicDuck.gain, 'duckUntil', depth, hold, release, attack); }
  // Silence: the music and the room tone stop breathing for a moment.
  hush(depth, hold, release, attack = 0.12) { this.push(this.musicDuck.gain, 'duckUntil', depth, hold, release, attack); this.push(this.hushAmb.gain, 'hushUntil', depth, hold, release, attack); }
  push(param, key, depth, hold, release, attack) {
    const now = this.ctx.currentTime, end = now + hold + release;
    if (this[key]?.depth < depth && this[key].until > now + hold * 0.5) return; // a deeper one is still running
    this[key] = { depth, until: now + hold };
    param.cancelScheduledValues(now); param.setTargetAtTime(depth, now, attack / 3); param.setTargetAtTime(1, now + attack + hold, release / 3); this.lastEnd = end;
  }

  // 0 = open air, 1 = deep inside somebody else's head or under the sea.
  drown(world, music, time) {
    if (Math.abs(world - (this.wet ?? 0)) < 0.004 && Math.abs(music - (this.wetMusic ?? 0)) < 0.004) return;
    this.wet = world; this.wetMusic = music;
    const cut = (k) => 20000 * Math.pow(260 / 20000, k), now = this.ctx.currentTime;
    this.water.frequency.setTargetAtTime(cut(world), now, time); this.musicWater.frequency.setTargetAtTime(cut(music), now, time);
    this.water.Q.setTargetAtTime(0.5 + world * 1.5, now, time);
  }
}

function filter(ctx, f) { const n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = Math.min(f, ctx.sampleRate * 0.49); n.Q.value = 0.5; return n; }
export function ramp(ctx, param, value, time = 0.05) {
  const now = ctx.currentTime;
  if (!time) { param.value = value; return; }
  param.cancelScheduledValues(now); param.setTargetAtTime(value, now, time);
}
// Straight up to 0.75, then bends so that it never reaches 1.
function softCurve() {
  const n = 2049, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1), a = Math.abs(x), y = a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22); c[i] = Math.sign(x) * y; }
  return c;
}
