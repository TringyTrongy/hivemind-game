import { Mixer } from './mixer.js';
import { Bank } from './bank.js';
import { Player } from './player.js';
import { Score } from './score/score.js';
import { ENGINE_AT } from './score/pulse.js';
import { Ambience } from './ambience.js';
import { Mouths } from './mouths.js';
import { Body } from './body.js';
import { Mood } from './mood.js';
import { hear } from './events.js';

const RUNS_ON = new Set(['lab', 'quarters', 'engine']); // decks where the engine is still alive unless a level says otherwise
const ROOM_RUSH = 99;

// All sound in the game. Reads the sim, never writes to it, and stays silent rather than fail.
//   new AudioEngine(); await start() from a click; setLevel(sim); frame(sim, events, dt); setVolume(kind, 0..1); suspend(); resume()
// Extras: cue(name) starts a piece of music by hand (the title screen has no sim events), line({...}) speaks a caption as it is shown.
export class AudioEngine {
  constructor(opts = {}) { this.opts = opts; this.volumes = {}; this.sim = null; this.running = false; this.wanted = true; this.words = []; this.errors = 0; }

  async start() {
    if (this.ctx) { this.wake(); return; }
    try {
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
      this.ctx = this.opts.context || (Ctx ? new Ctx({ latencyHint: 'interactive' }) : null); if (!this.ctx) return;
      try { if (globalThis.navigator?.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only newer iPhones have it */ }
      this.build(); this.wake(); this.watch();
      const cue = this.pendingCue; if (this.sim) this.setLevel(this.sim);
      if (cue) this.cue(cue);
      if (this.ctx.resume && !this.opts.context) await Promise.race([this.ctx.resume(), new Promise((ok) => setTimeout(ok, 800))]);
    } catch (e) { this.trouble(e); }
  }
  build() {
    const { ctx } = this;
    this.mixer = new Mixer(ctx); this.bank = new Bank(ctx, { sync: !!this.opts.sync }); if (this.opts.render) this.bank.render = this.opts.render;
    this.player = new Player(ctx, this.mixer, this.bank); this.score = new Score(ctx, this.mixer, this.bank, this.player); this.ambience = new Ambience(ctx, this.mixer, this.bank, this.player);
    this.mouths = new Mouths(this.player, this.bank, this.mixer); this.mood = new Mood(); this.body = new Body(ctx, this.player, this.mixer, this.mouths, this.bank);
    for (const [k, v] of Object.entries(this.volumes)) this.mixer.set(k, v);
    this.score.load(); this.bank.fill(); this.running = true;
    import('../story/story.js').then((m) => this.mouths.useStory(m.text), () => {});
  }

  // Phones stop the sound for calls, locks and other apps. Any touch afterwards brings it back.
  watch() {
    const back = () => { if (this.wanted && this.ctx.state !== 'running') this.wake(); };
    if (typeof addEventListener !== 'function' || this.opts.context) return;
    for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, back, { passive: true, capture: true });
    this.unwatch = () => { for (const t of ['pointerdown', 'touchend', 'keydown']) removeEventListener(t, back, { capture: true }); };
  }
  wake() {
    if (!this.ctx || this.opts.context) return;
    this.wanted = true; this.ctx.resume?.().catch?.(() => {});
    if (!this.woken) { this.woken = true; const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.ctx.destination); s.start(0); } // older iPhones open up only for a sound made inside the touch
  }
  suspend() { this.wanted = false; try { if (!this.opts.context) this.ctx?.suspend?.()?.catch?.(() => {}); } catch { /* nothing to stop */ } }
  resume() { try { this.wake(); } catch (e) { this.trouble(e); } }
  dispose() { this.running = false; this.unwatch?.(); this.bank?.close(); try { this.ctx?.close?.(); } catch { /* closed */ } }

  setVolume(kind, v) { this.volumes[kind] = v; try { this.mixer?.set(kind, v); } catch (e) { this.trouble(e); } }
  cue(name) { this.pendingCue = this.running ? null : name; try { this.score?.cue(name); } catch (e) { this.trouble(e); } }

  setLevel(sim) {
    this.sim = sim; if (!this.running) { this.pendingCue = null; return; } if (!sim) return;
    try {
      const theme = sim.level?.theme || 'lab'; this.theme = ENGINE_AT[theme] ? theme : 'lab'; this.engineOn = null; this.words = []; this.lastT = null; this.ranBefore = null;
      this.player.silence(0.3); this.mouths.stop(); this.mouths.forgetAll(); this.mouths.scan = 0; this.body.reset(); this.mood.reset(); this.ambience.leave(); this.ambience.setLevel(this.theme); this.score.setLevel(this.theme, sim);
      const key = 'echo-' + this.theme, set = (s) => { if (s && this.theme === key.slice(5)) this.mixer.setRoom(s); };
      this.bank.forgetGroup('room', (k) => k === key); set(this.bank.ask({ key, type: 'echo', theme: this.theme, rate: this.ctx.sampleRate, group: 'room', then: set }, ROOM_RUSH));
    } catch (e) { this.trouble(e); }
  }
  get engineRuns() { return this.sim?.engine !== false && (this.engineOn ?? RUNS_ON.has(this.theme)); }

  frame(sim, events, dt) {
    if (!this.running || !sim) return;
    try {
      if (sim !== this.sim) this.setLevel(sim);
      this.now = this.ctx.currentTime;
      const step = Math.min(0.1, Math.max(0, dt || 0)), still = sim.t === this.lastT; this.lastT = sim.t; this.stillFor = still ? (this.stillFor || 0) + step : 0;
      const paused = this.stillFor > 0.3 && sim.status !== 'exit';
      this.player.listen(sim); this.mood.step(sim, paused ? 0 : step);
      if (events?.length) hear(this, events);
      this.speakSoon(sim);
      this.score.frame(sim, this.mood, this.engineRuns && !paused, step); this.score.lean(this.body.bend || 1);
      this.ambience.frame(this.engineRuns, step, { paused, stalk: this.mood.stalk, still: this.score.solemn });
      this.ranBefore = this.engineRuns;
      if (paused) this.player.sweep(); else { this.body.frame(sim, this.mood, step); this.mouths.prepare(sim, step); }
    } catch (e) { this.trouble(e); }
  }

  // Stopping the engine: it runs down for five seconds, and then there is more silence than anyone aboard has ever heard.
  engine(on) {
    const was = this.ranBefore ?? on; this.engineOn = on; if ((this.sim.t || 0) < 0.6 || was === on) return;
    if (on) { this.player.play('engine_start', { prio: 9, wet: 0.4 }); return; }
    this.player.silence(0.25); this.player.play('engine_die', { prio: 9, wet: 0.5 }); this.score.engineStopped(); this.ambience.silence(13); this.mood.reset();
  }

  // Captions decide the wording and the moment, if they tell us (see `line`). Otherwise the audio looks the words up itself.
  speech(e, kind) { if (!this.led) this.words.push({ e, kind, due: this.now + 0.25 }); if (kind === 'say') this.score.told(e.key); }
  speakSoon(sim) { if (!this.words.length) return; for (const w of this.words) if (!this.led && w.due <= this.now) this.mouths[w.kind](sim, w.e); this.words = this.led ? [] : this.words.filter((w) => w.due > this.now); }
  // { kind: 'say' | 'intercom' | 'bark' | 'memory', text, id, mood }: called at the moment a line appears on screen.
  line(o) { if (!this.running || !o?.text) return; try { this.led = true; const e = { ...o, memory: o.kind === 'memory' }; this.mouths[o.kind === 'memory' ? 'say' : o.kind]?.(this.sim, e); } catch (err) { this.trouble(err); } }

  trouble(e) { if (this.errors++ < 3) console.warn('audio:', e?.stack || e); }
  // For tools: what is alive right now.
  report() { return { voices: this.player?.live.length, loops: this.player?.loops.size, singers: this.score?.choir.held.length, bytes: this.bank?.bytes, waiting: this.bank?.waiting.size, fight: this.mood?.fight, stalk: this.mood?.stalk }; }
}
