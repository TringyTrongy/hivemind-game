// One door to all synthesis: a job goes in, samples and their loudness come out. Same code in the worker and on the page.
import { makeRng, hash, Sound, loopFade } from './core.js';
import { CREATURE_SOUNDS } from './creature.js';
import { SHIP_SOUNDS } from './ship.js';
import { scream, gasp, groan, smothered, breathing, humTune } from './voices.js';
import { speak } from './speech.js';
import { singer, bowed, deep, bed, echo, radioTune } from './loops.js';
import { CATALOG } from './catalog.js';
import { loudest, peak } from './measure.js';

const FX = { ...CREATURE_SOUNDS, ...SHIP_SOUNDS };

// These are allowed their full weight. Everything else gives some of its low end back to them.
const HEAVY = new Set(['explode', 'engine_die', 'engine_start', 'slam_big', 'piston', 'piston_off', 'pound', 'pound_soft', 'heart', 'thunder', 'thread_in', 'nest_wake', 'death']);
const lighten = (x, sr, drop) => { const s = new Sound(0.001, sr, 1); s.out = x; s.lighten(115, drop); };

const JOBS = {
  fx: ({ name, take }, sr, rng) => { const x = FX[name](sr, rng, take); if (!CATALOG[name].loop) lighten(x, sr, HEAVY.has(name) ? 3 : 7); return [CATALOG[name].loop && name !== 'alarm' ? loopFade(x, Math.round(sr * 0.2)) : x]; },
  cry: ({ kind, who }, sr, rng) => [kind === 'gasp' ? gasp(who, sr, rng) : kind === 'groan' || kind === 'grunt' ? groan(who, sr, rng, kind === 'grunt') : kind === 'smothered' ? smothered(who, sr, rng) : kind === 'tune' ? humTune(who, sr, rng) : kind.startsWith('breath') ? breathing(who, sr, rng, kind === 'breath_out') : scream(who, sr, rng, kind)],
  speech: ({ text, who, style }, sr, rng) => [speak(text, who, sr, rng, style)],
  singer: (o, sr, rng) => singer(sr, rng, o), bowed: (o, sr, rng) => bowed(sr, rng, o), deep: (o, sr, rng) => deep(sr, rng, o), bed: (o, sr, rng) => bed(sr, rng, o), echo: (o, sr, rng) => echo(sr, rng, o), tune: (o, sr, rng) => [radioTune(sr, rng)],
};

export function render(job) {
  const rng = makeRng(hash(job.key)), t0 = Date.now(), channels = JOBS[job.type](job, job.rate, rng);
  for (const c of channels) for (let i = 0; i < c.length; i++) if (!Number.isFinite(c[i])) c[i] = 0;
  return { key: job.key, rate: job.rate, channels, loud: loudest(channels, job.rate), peak: Math.max(...channels.map(peak)), ms: Date.now() - t0 };
}
