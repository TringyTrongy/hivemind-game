// The clock. While the engine runs the ship keeps time and the music has to follow. Afterwards only the hunt has a beat.
const AHEAD = 0.28;
const NEAR = [[0, 1, 'piston'], [2, 0.5, 'piston_off'], [4, 0.8, 'piston'], [6, 0.5, 'piston_off'], [7, 0.28, 'piston_off'], [8, 0.95, 'piston'], [10, 0.5, 'piston_off'], [12, 0.8, 'piston'], [14, 0.5, 'piston_off']];
const FARTHER = [[0, 1, 'piston'], [4, 0.7, 'piston'], [8, 0.95, 'piston'], [12, 0.7, 'piston']];
const HUNT = [[0, 1, 'pound'], [6, 0.45, 'pound_soft'], [8, 0.75, 'pound'], [15, 0.35, 'pound_soft']];
const SLAUGHTER = [[0, 1, 'pound'], [3, 0.55, 'pound_soft'], [6, 0.8, 'pound'], [8, 0.9, 'pound'], [11, 0.5, 'pound_soft'], [13, 0.5, 'pound_soft'], [14, 0.8, 'pound'], [15, 0.4, 'pound_soft']];
// How the engine reaches each place: [gain, low-pass]. Zero where no engine is expected unless a level says so.
export const ENGINE_AT = { engine: [1, 0], quarters: [0.16, 260], lab: [0.1, 190], bridge: [0.1, 170], weather: [0.12, 220], hold: [0.16, 200], moonpool: [0.12, 170], trench: [0, 100] };

export class Pulse {
  constructor(ctx, player) { this.ctx = ctx; this.player = player; this.next = 0; this.step = 0; this.bar = 0; }
  // Returns true on the tick when a new bar begins, so that harmony can change with it.
  run(now, { engine, theme, fight, silent }) {
    const [gain, cut] = ENGINE_AT[theme] || [0.12, 200], bpm = engine ? 76 : 84, eighth = 30 / bpm; let turned = false;
    if (this.next < now - 0.5) { this.next = now + 0.05; this.step = 0; }
    while (this.next < now + AHEAD) {
      const i = this.step % 16, delay = Math.max(0, this.next - now);
      if (i === 0) { this.bar++; turned = true; this.thin = Math.random() < 0.3; } // some bars keep only their first beat
      if (engine && gain > 0) for (const [k, v, name] of theme === 'engine' ? NEAR : FARTHER) if (k === i) this.player.play(name, { gain: gain * v * (0.92 + Math.random() * 0.16), cut, delay, strip: 'fx', wet: theme === 'engine' ? 0.12 : 0.3, prio: 3, pan: name === 'piston' ? (k % 8 ? 0.25 : -0.25) : 0.4 });
      if (fight > 0.22 && !silent) for (const [k, v, name] of fight > 0.62 ? SLAUGHTER : HUNT) if (k === i && (k === 0 || !this.thin) && (v > 0.7 || Math.random() < 0.8)) this.player.play(name, { gain: v * Math.min(1, 0.35 + fight * 0.75), delay, strip: 'music', wet: 0.3, prio: 3, pan: 0, rate: 1 });
      this.step++; this.next += eighth;
    }
    return turned;
  }
  halt(now, seconds) { this.next = now + seconds; this.step = 0; }
}
