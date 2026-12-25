import { clamp, dist } from './util.js';

const FLOOR = { quarters: 'wood', bridge: 'wood', hold: 'wet', weather: 'wet', moonpool: 'wet' };
const STUFF = { crate: 'wood', chair: 'wood', barrel: 'metal', fuel: 'metal', anchor: 'metal', toolbox: 'metal', bottle: 'glass', monitor: 'glass', fish: 'soft', bag: 'soft' };
const DOOR = { slide: 'door_slide', clear: 'door_clear', heavy: 'door_heavy', bulk: 'door_bulk', plank: 'door_plank', grate: 'door_grate', glass: 'door_slide' };
const DOOR_BREAK = { plank: 'wood_smash', grate: 'grate_break', glass: 'glass_smash' };
const USE = { lever: 'lever', panel: 'panel', valve: 'valve', breaker: 'breaker', radio: 'radio', alarm: 'panel' };
const SMASH = { crate: 'crate_smash', chair: 'crate_smash', barrel: 'grate_break', bottle: 'bottle_smash', pot: 'bottle_smash', monitor: 'monitor_smash', strain: 'strain', extinguisher: 'steam' };
const jitter = (n = 0.12) => 1 + (Math.random() * 2 - 1) * n;

// What each event sounds like. `a` is the engine room of the audio: { sim, player, mixer, mouths, score, ambience, body, mood, now }.
const ON = {
  // ---- the creature ----
  grip(a, e) {
    const v = clamp((a.sim.creature.speed || 0) / 11, 0, 1); if (!e.quiet && Math.random() < 0.3) return;
    a.player.play('grip', { ...at(e), gap: e.quiet ? 0.35 : 0.075, gain: (e.quiet ? 0.35 : e.power ? 0.4 + e.power * 0.6 : 0.5 + v * 0.5) * (0.45 + Math.random() * 0.55), rate: jitter(0.22) * (1.06 - (a.sim.creature.mass || 3) * 0.015), wet: 0.12, prio: 0 });
  },
  whip(a, e) { a.player.play('whip', { ...at(e), gap: 0.09, gain: e.hit ? 1 : 0.7, rate: jitter(), prio: 2 }); },
  grab(a, e) {
    if (e.kind === 'wall') return; a.player.play('grab', { ...at(e), gain: e.kind === 'human' ? 1 : 0.6, rate: jitter(0.1), prio: 3 });
    if (e.kind === 'prop') a.player.play('prop_soft', { ...at(e), gain: 0.5 }); else if (e.kind === 'lamp') a.player.play('prop_tin', { ...at(e), gain: 0.5 }); else if (e.kind === 'door') a.player.play('strain', { ...at(e), gain: 0.4, rate: 1.3 });
  },
  throw(a, e) { a.player.play('throw', { ...at(e), rate: jitter(), prio: 2 }); },
  drop(a, e) { a.player.play('drop', { ...at(e), rate: jitter() }); },
  slam(a, e) {
    const p = e.power ?? 0.5, size = p < 0.42 ? 'slam_small' : p < 0.78 ? 'slam_mid' : 'slam_big';
    a.player.play(size, { ...at(e), key: 'slam', gap: 0.07, gain: 0.65 + p * 0.4, rate: jitter(0.1), wet: 0.3 + p * 0.15, prio: 4, wall: 1600 });
    if (e.kind === 'human') a.player.play('slam_body', { ...at(e), gap: 0.07, gain: 0.7 + p * 0.3, rate: jitter(0.08), prio: 3 });
    if (e.kind === 'body') a.player.play('squelch', { ...at(e), gap: 0.1, gain: 0.5 + p, rate: jitter(0.12) * 0.85 });
    if (p > 0.5) a.mixer.duck(1 - p * 0.55, 0.08, 0.7); a.mood.excite(0.06 + p * 0.1);
  },
  // Two knuckles on a steel door. It carries, because it is meant to.
  knock(a, e) { const dull = a.theme === 'quarters' || a.theme === 'bridge'; for (const [d, g] of [[0, 1], [0.17, 0.75]]) { a.player.play(dull ? 'prop_wood' : 'prop_metal', { ...at(e), key: 'knock' + d, delay: d, gain: 1.25 * g, rate: (dull ? 0.8 : 0.72) * jitter(0.05), wet: 0.5, prio: 4 }); a.player.play('slam_small', { ...at(e), key: 'thud' + d, delay: d, gain: 0.45 * g, rate: 1.35, cut: 900, wet: 0.4, prio: 3 }); } },
  // The choir stands up, and the last three people in it all talk at once.
  feast(a, e) {
    if (e.start === false) { a.player.play('pound', { strip: 'music', gain: 0.7, wet: 0.5, prio: 5 }); a.mouths.murmur(a.sim, 1); return; }
    a.player.play('surge', { ...at(e), rate: 0.6, gain: 1.1, prio: 6, wet: 0.5 }); a.player.play('pound', { strip: 'music', gain: 1, wet: 0.5, prio: 6 }); a.mixer.duck(0.45, 0.5, 1.4);
    a.score.choir.tune(a.now, { notes: 5, stretch: 0.62, gain: 2.1, up: 12 }); a.mouths.murmur(a.sim); a.mood.excite(0.4);
  },
  feast_end(a, e) { a.player.play('dim_off', { ...at(e), gain: 1.2, rate: 0.8, prio: 4, wet: 0.4 }); a.mixer.duck(0.6, 0.6, 1.5); },
  squelch(a, e) { a.player.play('squelch', { ...at(e), gap: 0.1, rate: jitter() }); },
  eat_start(a, e) { a.player.play('eat_start', { ...at(e), rate: jitter(0.06), prio: 4 }); a.mouths.cry(a.sim.byId?.(e.id), 'smothered', { delay: 0.04, wall: false }); a.mixer.duck(0.45, 0.6, 0.6); },
  // Struggle, gulp, a breath of nothing. Then the choir has one more.
  eat(a, e) {
    a.player.play('eat', { ...at(e), rate: jitter(0.06), prio: 6, wet: 0.35 }); a.mixer.hush(0.05, 0.85, 1.1, 0.05); a.score.welcome(1.15); a.mood.excite(0.2);
  },
  light_gain(a, e, all) { if (all.some((o) => o.type === 'eat' || o.type === 'pickup' || o.type === 'nest_wake')) return; a.player.play('wisp', { ...at(e), gap: 0.2, gain: 0.5, rate: a.score.noteRate(440), strip: 'music', wet: 0.4 }); },
  light_lose(a) { a.score.crack(); a.mixer.duck(0.5, 0.35, 0.8); },
  hurt(a, e) {
    const k = e.amount ?? 1, hot = ['fire', 'flame', 'light', 'steam', 'spark', 'shock'].includes(e.kind);
    if (k < 0.3 || (hot && k < 0.9)) { a.body.burned(k); if (hot && a.body.burn > 0.45) a.player.play('hurt_fire', { ...at(e), gap: 1.1, gain: 0.6, rate: jitter() }); return; }
    a.player.play(e.kind === 'blast' ? 'hurt_blast' : hot ? 'hurt_fire' : 'hurt_bullet', { ...at(e), key: 'hurt', gap: 0.16, rate: jitter(0.1) * (1.15 - (a.sim.creature.mass || 3) * 0.02), prio: 5 }); a.mixer.duck(0.6, 0.1, 0.5);
  },
  death(a, e) { a.player.play('death', { ...at(e), prio: 9, wet: 0.5 }); a.score.quiet(3.4, 0.06); a.ambience.silence(2.2); a.mouths.stop(); },
  respawn(a, e) { a.player.play('respawn', { ...at(e), prio: 6 }); a.mood.reset(); },
  surge(a, e) { a.player.play('surge', { ...at(e), rate: jitter(0.08) * (1.12 - (a.sim.creature.mass || 3) * 0.02), prio: 4 }); a.mixer.duck(0.7, 0.1, 0.5); },
  dim_on(a, e) { a.player.play('dim_on', { ...at(e), gap: 0.3, prio: 3 }); },
  dim_off(a, e) { a.player.play('dim_off', { ...at(e), gap: 0.3, prio: 2 }); },
  hum(a, e) { sonar(a, e); },
  shed(a, e) { a.player.play('shed', { ...at(e), prio: 3 }); },
  pickup(a, e) { a.player.play(e.kind === 'memory' ? 'memory' : e.kind === 'egg' ? 'egg' : 'wisp', { ...at(e), prio: 3, wet: 0.45, rate: e.kind === 'wisp' ? a.score.noteRate(440) : 1 }); if (e.kind === 'memory') a.mixer.duck(0.4, 1.6, 1.5); },
  thread_start(a, e) { if (e.from) a.player.play('thread_start', { ...at(e), gain: 0.4, gap: 0.12, rate: jitter(0.2) }); else a.body.pull = a.player.play('thread_start', { ...at(e), prio: 4, rate: jitter(0.05) }); },
  thread_fail(a, e) { a.player.play('thread_fail', { ...at(e), gap: 0.2 }); },
  thread_in(a, e) {
    a.body.pull = null; if (a.now < (a.lastIn || 0) + 1.2) return a.player.play('wisp', { ...at(e), gain: 0.8, rate: a.score.noteRate(440), wet: 0.5 }); a.lastIn = a.now;
    a.player.play('thread_in', { ...at(e), pan: 0, prio: 6, strip: 'near' }); a.body.dive(); a.mixer.duck(0.25, 0.5, 1.6); a.mouths.cry(a.sim.byId?.(e.id), 'gasp', { gain: 0.6, delay: 0.1 });
  },
  thread_snap(a, e) { a.player.play('thread_fail', { ...at(e), gain: 1.8, rate: 0.8, prio: 4, strip: 'near' }); },
  switch(a, e) { a.player.play('thread_out', { gap: 0.25, gain: 0.45, rate: e.id ? 1.5 : 1.15, strip: 'near', prio: 3 }); if (e.id) a.body.dive(0.45); },
  // Far away, something is biting the rest of you. Felt more than heard.
  body_attacked(a, e) { a.player.play('hurt_bullet', { gap: 0.5, cut: 700, gain: 0.8, strip: 'near', prio: 5, pan: e.x === undefined ? 0 : clamp((e.x - a.player.ear.x) / 13, -0.8, 0.8) }); a.mixer.duck(0.4, 0.2, 0.8); },
  thread_out(a, e) { a.player.play('thread_out', { ...at(e), gap: 0.4, prio: 4, strip: 'near' }); },
  host_die(a, e) { a.mouths.cry(a.sim.byId?.(e.id), 'groan', { gain: 1.2 }); a.player.play('thread_fail', { ...at(e), gain: 1.4, rate: 0.7 }); a.score.crack(0.7); },
  nest_wake(a, e) { a.player.play('nest_wake', { ...at(e), prio: 6, wet: 0.5 }); a.mixer.duck(0.45, 1.5, 2); },
  checkpoint(a, e, all) { if (!all.some((o) => o.type === 'nest_wake')) a.player.play('checkpoint', { prio: 3, wet: 0.4 }); },
  give(a) { a.player.play('give', { prio: 6, wet: 0.5, gap: 1 }); a.mixer.duck(0.3, 1.4, 2); },

  // ---- things ----
  smash(a, e) { const n = SMASH[e.kind]; if (n) a.player.play(n, { ...at(e), rate: jitter(0.1), prio: 3, wall: 1800 }); else a.player.play(stuff(e.kind), { ...at(e), gain: 1.3 }); },
  prop_hit(a, e) { const n = stuff(e.kind), p = e.power ?? 0.4; a.player.play(p > 0.7 && n === 'prop_metal' ? 'slam_small' : n, { ...at(e), gap: 0.05, gain: 0.25 + p, rate: jitter(0.14) * (e.kind === 'anchor' ? 0.55 : 1), wet: 0.25, wall: 1400 }); },
  door(a, e) { a.player.play(DOOR[e.kind] || 'door_slide', { ...at(e), gap: 0.12, rate: jitter(0.05) * (e.open ? 1 : 0.94), prio: e.kind === 'bulk' || e.kind === 'heavy' ? 4 : 2, wall: 1300, wet: 0.35, reach: e.kind === 'bulk' ? 1.8 : 1 }); },
  door_break(a, e) {
    const n = DOOR_BREAK[e.kind] || 'metal_tear'; a.player.play(n, { ...at(e), rate: jitter(0.08), prio: 5, wet: 0.4, wall: 2200 });
    a.player.play(n === 'metal_tear' ? 'slam_big' : 'slam_small', { ...at(e), delay: n === 'metal_tear' ? 0.68 : 0, prio: 4 }); a.mixer.duck(0.5, 0.2, 0.9); a.mood.excite(0.12);
  },
  lamp_break(a, e) { a.player.play('lamp_break', { ...at(e), gap: 0.05, rate: jitter(0.12), prio: 3, wall: 2500 }); },
  lamp_flicker(a, e) { a.player.play('lamp_flicker', { ...at(e), gap: 0.15, rate: jitter(0.2) }); },
  use(a, e) { a.player.play(e.ok === false ? 'refuse' : USE[e.kind] || 'lever', { ...at(e), gap: 0.1, rate: jitter(0.04), prio: 3, wet: 0.3 }); },
  shot(a, e) { a.player.play(e.kind === 'carbine' ? 'carbine' : 'pistol', { ...at(e), gap: 0.05, rate: jitter(0.06), prio: 4, wet: 0.45, wall: 1500, reach: 1.5 }); a.mixer.duck(0.7, 0.05, 0.4); a.mood.excite(0.1); },
  hit(a, e) { if (e.what === 'human') a.player.play('hit_body', { ...at(e), gap: 0.09, rate: jitter(), prio: 2 }), cryOut(a, e); else a.player.play('swing', { ...at(e), gap: 0.1, rate: jitter() }); },
  ricochet(a, e) { a.player.play('ricochet', { ...at(e), gap: 0.05, rate: jitter(0.2), wet: 0.35 }); },
  flame_on(a, e) { if (e.from) a.body.torched(e.from, e.x, e.y, e.len); a.player.play('flame_on', { ...at(e), key: 'flame' + (e.from || e.id), gap: e.from ? 1.2 : 0.1, gain: 0.8, rate: jitter(), wall: 1200, prio: 2 }); },
  flame_wind(a, e) { a.player.play('steam', { ...at(e), gain: 0.5, rate: 1.4, gap: 0.3 }); },
  steam(a, e) { a.player.play('steam', { ...at(e), gap: 0.1, rate: jitter(), wall: 1200 }); },
  tank_leak(a, e) { a.player.play('steam', { ...at(e), rate: 1.25, gain: 1.6, prio: 3 }); },
  explode(a, e) { a.player.play('explode', { ...at(e), rate: jitter(0.08) * clamp(1.25 - (e.r || 3.6) * 0.06, 0.8, 1.2), prio: 9, wet: 0.4, wall: 1500, reach: 2 }); a.mixer.duck(0.12, 0.5, 2.2); a.mood.excite(0.45); },
  splash(a, e) { const p = e.power ?? 0.4; a.player.play(p > 0.5 ? 'splash_big' : 'splash_small', { ...at(e), gap: 0.12, gain: 0.5 + p * 0.6, rate: jitter(0.12), wet: 0.4, prio: 2 }); },
  water(a, e) { a.player.play('flood', { ...at(e), gap: 2, prio: 5, reach: 2.5, wet: 0.4 }); },
  thunder(a) { const far = Math.random() * 1.4; a.player.play('thunder', { delay: 0.12 + far, gain: 1 - far * 0.35, rate: jitter(0.12), cut: far > 0.7 ? 900 : 0, prio: 5, pan: Math.random() - 0.5, wet: 0.35, gap: 0.6 }); a.mixer.duck(0.6, 0.3, 1.5); },
  alarm(a, e) { if (e.on) { a.player.play('lever', { gain: 0.8 }); a.mood.excite(0.25); } },
  engine(a, e) { a.engine(e.on !== false); },
  // Said again three times a second while it lasts: the bang belongs to the first, the loop in body.js does the rest.
  shock(a, e) { const fresh = a.now > (a.shockUntil || 0); a.shockUntil = a.now + 0.8; if (!fresh) return; a.player.play('breaker', { ...at(e), rate: 1.3, prio: 5, reach: 2 }); a.player.play('lamp_break', { ...at(e), gain: 0.7, reach: 2 }); a.mixer.duck(0.5, 0.3, 1); },
  station(a, e) { a.player.play(e.on ? 'lever' : 'refuse', { ...at(e), gain: 0.8, prio: 3 }); },

  // ---- people ----
  footstep(a, e) {
    const h = a.sim.byId?.(e.id), wet = a.sim.waterAt?.(e.x, e.y - 0.15), floor = wet ? 'wet' : FLOOR[a.theme] || 'steel', big = h?.kind === 'suit' || a.sim.playAs, fast = Math.abs(h?.vx || 0) > 3.2;
    if (big) return a.player.play('slam_small', { ...at(e), key: 'boot', gap: 0.12, gain: e.heavy ? 0.6 : 0.34, rate: 0.78 * jitter(0.06), cut: a.sim.playAs ? 420 : 1200, wet: 0.35, prio: 2 });
    a.player.play('footstep_' + floor, { ...at(e), key: 'step' + e.id, gap: 0.1, gain: (fast ? 1.35 : 0.85) * (h?.host ? 0.8 : 1), rate: jitter(0.1), wet: 0.28, wall: 900, prio: 1 });
  },
  climb(a, e) { a.player.play('climb', { ...at(e), gap: 0.16, rate: jitter(), wall: 1200 }); },
  fall_body(a, e) { a.player.play('fall_body', { ...at(e), gap: 0.08, rate: jitter(0.1), prio: 3, wall: 1300 }); if (e.id) a.mouths.cry(a.sim.byId?.(e.id), 'groan'); },
  scream(a, e) { const h = a.sim.byId?.(e.id); if (a.now < (a.screamAt || 0)) return; a.screamAt = a.now + 0.2; a.mouths.cry(h, e.held ? 'held' : 'run', { prio: 5 }); a.mood.excite(0.12); },
  shout(a, e) { a.mouths.cry(a.sim.byId?.(e.id), 'short', { gain: 0.8 }); },
  gasp(a, e) { a.mouths.cry(a.sim.byId?.(e.id), 'gasp'); },
  noticed(a, e) { if (Math.random() < 0.5) a.mouths.cry(a.sim.byId?.(e.id), 'gasp', { gain: 0.55 }); },
  host_known(a, e) { a.mouths.cry(a.sim.byId?.(e.id), 'short', { gain: 0.8 }); a.player.play('pound', { strip: 'music', gain: 0.8, wet: 0.5, prio: 4, gap: 4 }); a.mood.excite(0.2); },
  host_suspect(a, e) { a.mouths.cry(a.sim.byId?.(e.id), 'gasp', { gain: 0.7 }); },
  spotted(a, e) { a.mouths.cry(a.sim.byId?.(e.id), 'gasp'); if (a.now > (a.stungAt || 0)) { a.stungAt = a.now + 6; a.player.play('pound', { strip: 'music', gain: 0.8, wet: 0.5, prio: 4 }); } a.mood.excite(0.1); },
  bark(a, e) { a.speech(e, 'bark'); }, say(a, e) { a.speech(e, 'say'); }, intercom(a, e) { a.speech(e, 'intercom'); },
  call(a, e) { const h = a.sim.byId?.(e.id); if (h) a.mouths.call(h); },
  reload(a, e) { a.player.play('climb', { ...at(e), rate: 1.7 }); a.player.play('climb', { ...at(e), rate: 1.3, delay: Math.min(1.2, (e.time || 1) * 0.7) }); },
  disarm(a, e) { a.player.play('prop_tin', { ...at(e), rate: 0.7, prio: 2 }); }, rearm(a, e) { a.player.play('climb', { ...at(e), rate: 1.4 }); },

  // ---- the suit and the robot ----
  claw_wind(a, e) { a.player.play('valve', { ...at(e), rate: clamp(1.1 / ((e.time || 0.6) + 0.2), 0.9, 1.9), gain: 0.7, prio: 4 }); },
  claw(a, e) { a.player.play('slam_mid', { ...at(e), gain: 0.9, rate: 1.15, prio: 4 }); a.player.play('grate_break', { ...at(e), gain: 0.5, rate: 0.8 }); },
  hose_pull(a, e) { a.player.play('strain', { ...at(e), rate: 1.4, prio: 3 }); a.player.play('steam', { ...at(e), gain: 0.8, delay: 0.1 }); },
  suit_open(a, e) { a.player.play('metal_tear', { ...at(e), gain: 0.7, prio: 5 }); a.player.play('steam', { ...at(e), gain: 2, delay: 0.3 }); },
  suit_turn(a, e) { a.player.play('strain', { ...at(e), gain: 0.35, rate: 1.2, gap: 0.6 }); },
  rov_cut(a, e) { a.player.play('ricochet', { ...at(e), gap: 0.09, gain: 0.7, rate: jitter(0.3) }); }, rov_spot(a, e) { a.player.play('door_clear', { ...at(e), gap: 1, rate: 1.5, gain: 0.9, cut: 2500 }); },
  rov_in(a, e) { a.player.play('panel', { ...at(e), rate: 1.2 }); }, rov_idle(a, e) { a.player.play('breaker', { ...at(e), rate: 1.8, gain: 0.35 }); },
  rov_lost(a, e) { a.player.play('panel', { ...at(e), gap: 1, rate: 0.75, cut: 2000 }); }, rov_down(a, e) { a.player.play('monitor_smash', { ...at(e), prio: 4, rate: 0.85 }); a.player.play('breaker', { ...at(e), gain: 0.6, delay: 0.1 }); },

  music(a, e) { a.score.cue(String(e.cue || '')); },
  flag(a, e) { if (e.name === 'ending.take') a.score.cue('ending_take'); else if (e.name === 'ending.release' || e.name === 'ending.alone') a.score.cue('ending_release'); },
  exit(a) { a.mixer.duck(0.35, 1.2, 2.5, 1); a.mouths.stop(); },
  radio(a, e) { a.player.play('radio', { ...at(e), gap: 0.5 }); },
};
ON.step = (a, e) => ON.grip(a, { ...e, quiet: true });

const at = (e) => ({ x: e.x, y: e.y });
const stuff = (kind) => 'prop_' + (STUFF[kind] || 'tin');
function cryOut(a, e) {
  let who = null, bd = 1.2; for (const h of a.sim.humans || []) { const d = dist(h.x, h.y - 1, e.x, e.y); if (d < bd && h.alive && !h.gone) { bd = d; who = h; } }
  if (who && a.now > (who.id === a.gruntId ? a.gruntAt || 0 : 0)) { a.gruntId = who.id; a.gruntAt = a.now + 0.5; a.mouths.cry(who, 'grunt', { gain: 0.9 }); }
}

// The hum goes out and the room answers: one echo from each of the nearest walls around, late and dull if they are far.
function sonar(a, e) {
  a.player.play('hum', { ...at(e), prio: 5, wet: 0.6, rate: jitter(0.02) }); a.mixer.duck(0.55, 1.2, 1.8);
  const hits = [], solid = a.sim.solidAt; if (!solid) return;
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2, cx = Math.cos(t), cy = Math.sin(t); let d = 1; while (d < 24 && !solid(Math.floor(e.x + cx * d), Math.floor(e.y + cy * d))) d += 0.5; hits.push([d, cx]); }
  hits.sort((p, q) => p[0] - q[0]);
  [hits[2], hits[5], hits[8], hits[11]].forEach(([d, side], i) => a.player.play('hum', { key: 'echo' + i, pan: clamp(side * 0.8, -0.8, 0.8), delay: 0.12 + d * 0.062, gain: 0.42 / (1 + d * 0.1) * (1 - i * 0.12), cut: 2400 / (1 + d * 0.16), wet: 0.8, prio: 2, rate: 1 }));
}

export function hear(a, events) {
  for (const e of events) { const fn = ON[e.type]; if (!fn) continue; try { fn(a, e, events); } catch (err) { a.trouble(err); } }
}
