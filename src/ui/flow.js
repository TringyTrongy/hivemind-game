import * as save from '../save.js';
import { resetStory } from '../story/story.js';
import { strike } from '../camera.js';
import { gainLight } from '../sim/creature.js';

// Which deck comes when, and what is carried along: from the title to the last card.
export class Flow {
  constructor(game) { this.game = game; this.arrival = {}; this.busy = false; }

  decks() { const real = this.game.levels.filter((l) => l.id !== 'test'); return real.length ? real : this.game.levels; }
  isOpen(l) { const p = this.game.progress; return p.unlocked.includes(l.id) || !!p.records[l.id]; }
  savedRun() { return this.run === undefined ? (this.run = save.loadRun(this.game.levels)) : this.run; }

  // Behind the title the game itself is running, with nobody at the controls.
  title() {
    this.veil(() => {
      const { game } = this, run = this.savedRun(), def = run?.def.playAs ? this.decks()[0] : run?.def || this.decks()[0];
      game.mode = 'title'; if (game.renderer.opts) game.renderer.opts.star = 1; game.load(def.id, { assist: { noDamage: true } }); gainLight(game.sim, 9, null); strike(innerHeight > innerWidth ? { zoom: 2.15, x: 0.66, y: 0.475 } : innerHeight < 480 ? { zoom: 1.6, x: 0.78, y: 0.42 } : { zoom: 2.2, x: 0.69, y: 0.41 }); game.events.length = 0; game.paused = false; game.audio.cue?.('title');
      game.ui.reset(); game.ui.openOnly('title');
    });
  }

  newGame() { resetStory(); this.startDeck(this.decks()[0], {}); }
  startDeck(l, profile = this.game.progress.arrivals[l.id] || {}) { this.veil(() => this.begin(l, profile, null)); }
  resume() {
    const run = this.savedRun();
    if (!run) return this.newGame();
    this.veil(() => this.begin(run.def, run.profile, run.checkpoint));
  }
  lastNest() { this.veil(() => { this.game.sim.respawn(); this.game.ui.reset(); this.game.ui.closeAll(); }); }
  leave() { this.title(); }

  begin(l, profile, checkpoint) {
    const { game } = this, def = game.levels.find((d) => d.id === l.id) || l, p = game.progress;
    this.arrival = profile; this.done = false; game.mode = 'play'; if (game.renderer.opts) game.renderer.opts.star = 0; strike(); game.ui.reset();
    game.load(def.id, { ...profile, assist: { ...game.settings.assist } });
    if (checkpoint) {
      try { game.sim.load(checkpoint); game.sim.saved = checkpoint; Object.assign(game.sim.camera, { x: checkpoint.creature.x, y: checkpoint.creature.y }); game.events.length = 0; game.sim.events = []; } catch (e) { console.warn('checkpoint did not fit, starting the deck again', e.message); game.load(def.id, { ...profile, assist: { ...game.settings.assist } }); checkpoint = null; }
    }
    if (def.id !== 'test' && !p.unlocked.includes(def.id)) p.unlocked.push(def.id);
    if (!p.arrivals[def.id]) p.arrivals[def.id] = profile;
    this.keep(); game.ui.closeAll();
    if (!game.events.some((e) => e.type === 'scene' && /^title/.test(e.key))) game.ui.deckCard(def);
  }

  // Remember this moment. Called at every checkpoint.
  keep() {
    const { game } = this, l = game.levels.find((d) => d.id === game.sim.level.id);
    if (!l || game.mode !== 'play') return;
    save.saveRun(l, this.arrival, game.sim.saved); this.run = undefined; save.saveProgress(game.progress);
  }

  frame(events) {
    const { game } = this;
    if (game.mode !== 'play') return;
    if (events.some((e) => e.type === 'checkpoint')) this.keep();
    if (game.sim.status === 'exit' && !this.done && !game.ui.blocking()) this.complete();
  }

  // What the next deck is told about this one.
  carried() {
    const { sim } = this.game, cr = sim.creature, flags = Object.fromEntries(Object.entries(sim.flags).filter(([k]) => k.includes(':') || k.startsWith('story.')));
    return { mass: sim.playAs ? this.arrival.mass : cr.mass + cr.spent, powers: [...sim.powers], stats: structuredClone(sim.stats), flags };
  }
  after(l) { const decks = this.decks(), to = this.game.sim.exitTo; return decks.find((d) => d.id === to) || decks[decks.findIndex((d) => d.id === l.id) + 1] || null; }

  complete() {
    this.done = true;
    const { game } = this, { sim, progress } = game, l = sim.level, was = { eaten: 0, spared: 0, t: 0, memories: [], ...this.arrival.stats }, now = sim.stats, next = this.after(l), r = progress.records[l.id];
    const card = { sim, taken: now.eaten - was.eaten, spared: now.spared - was.spared, time: now.t - was.t, kept: now.memories.length - was.memories.length, keepTotal: now.memories.length - was.memories.length + sim.pickups.filter((p) => p.kind === 'memory').length, next };
    if (l.id !== 'test') progress.records[l.id] = { t: Math.min(card.time, r?.t ?? Infinity), eaten: Math.max(card.taken, r?.eaten || 0), spared: Math.max(card.spared, r?.spared || 0) };
    this.nextDeck = next; this.nextProfile = this.carried();
    if (next) { progress.arrivals[next.id] = this.nextProfile; if (!progress.unlocked.includes(next.id)) progress.unlocked.push(next.id); save.saveRun(next, this.nextProfile, null); }
    else { save.forgetRun(); for (const k of ['eaten', 'spared', 'deaths', 't']) progress.totals[k] += now[k]; }
    this.run = undefined; save.saveProgress(progress);
    if (!next) game.ui.openOnly('ending', now);
    else if (l.playAs) this.next(); // the Dive ends in black, without a tally
    else game.ui.openOnly('complete', card);
  }
  next() { if (this.nextDeck) this.startDeck(this.nextDeck, this.nextProfile); else this.title(); }

  // Everything that swaps the picture happens behind a short black.
  veil(change) {
    if (this.busy) return;
    this.busy = true; const { ui } = this.game;
    ui.veil(true);
    setTimeout(() => { this.busy = false; try { change(); } finally { ui.veil(false); } }, this.first ? 380 : 0);
    this.first = true;
  }
}
