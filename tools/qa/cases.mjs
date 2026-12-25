// Each case plays with the inputs of a player and returns a sentence if the fault is there, or null.
import { Player, reload, walks, level, createSim, jsonSave, carried, DT } from './lib.mjs';

const seconds = (sim, s, input) => { for (let t = 0; t < s && sim.status !== 'exit'; t += DT) sim.step(input ? input(sim) : { mx: 0, my: 0, ax: sim.creature.x, ay: sim.creature.y }); };

// The moon pool: a checkpoint in the middle of a script forgets what comes after it.
export async function moonpool_choice_lost(log) {
  const p = new Player('moonpool'), { walkthrough } = await walks('moonpool');
  p.play(walkthrough, (it) => it[0] === 'wait' && it[1] === 'flag:open');
  p.try('wait', 'flag:open', 20);
  const s = reload(p.sim); seconds(s, 12);
  p.wait(12);
  log(`played on:  objective ${p.sim.objective}, goal ${p.sim.goal}, "hands.choice" heard ${p.heard('hands.choice')}`);
  log(`Continue:   objective ${s.objective}, goal ${s.goal}, waiting ${s.waiting.length}`);
  return p.sim.objective !== s.objective ? 'after Continue from the pool checkpoint the choice is never explained, objective and goal stay old' : null;
}

// Letting people go before the floor is open counts them, so "let1" is never set.
export async function moonpool_wrong_ending(log) {
  const p = new Player('moonpool'), { walkthrough } = await walks('moonpool');
  p.play(walkthrough, (it) => it[0] === 'wait' && it[1] === 'flag:open');
  p.do('press', 'release'); p.wait(0.5);
  p.try('wait', 'flag:open', 20);
  for (let i = 0; i < 40 && p.sim.hosts().length; i++) { p.do('press', 'release'); p.wait(0.3); }
  log(`minds ${p.sim.hosts().length}, freed ${p.sim.stats.freed}, flags ${Object.keys(p.sim.flags).filter((f) => /^let/.test(f))}`);
  p.try('goto', 126, 34); p.try('goto', 126, 50); p.try('goto', 116, 72); p.try('goto', 122, 98); p.wait(8);
  const got = Object.keys(p.sim.flags).filter((f) => /^ending/.test(f));
  log(`ending flags: ${got}, scene ${p.log.filter((l) => l.type === 'scene').map((l) => l.key)}`);
  return got.includes('ending.release') ? null : `released ${p.sim.stats.freed} people, got ${got}`;
}

// The Dive: stepping off the stage to the left is the end of the game.
export async function dive_left_of_stage(log) {
  const p = new Player('dive'), h = () => p.sim.byId('emrys'), go = (mx, my, s) => { for (let t = 0; t < s; t += DT) p.step({ mx, my, ax: h().x + mx * 4, ay: h().y }); };
  while (h().y < 31.5 && p.sim.t < 60) go(0, 0, 0.2);
  go(0, 0, 3); go(-1, 0, 4);
  let high = 99, far = 0;
  for (let i = 0; i < 150; i++) { go(1, -1, 0.2 + (i % 5) * 0.3); high = Math.min(high, h().y); far = Math.max(far, h().x); go(1, 0, 0.2 + (i % 3) * 0.3); }
  const m = p.sim.byId('stage');
  log(`stage rests with its top at ${(m.y - m.h / 2).toFixed(1)}; from the ground to its left the best of 150 hops lifts the feet to ${high.toFixed(1)}`);
  log(`furthest right in ${(p.sim.t - 40).toFixed(0)} s: x ${far.toFixed(1)}. Last checkpoint: the start of the deck`);
  return far < 13 ? 'Emrys is walled in between the rock and the stage for good' : null;
}

// Weather: the crane zone is first entered after the crane has done its work, and takes the goal back.
export async function weather_goal_goes_back(log) {
  const { walkthrough } = await walks('weather'), p = new Player('weather', { profile: { powers: ['thread', 'surge', 'dim'] } });
  let last = null, back = false; const st = p.step.bind(p); p.step = (i) => { st(i); if (p.sim.goal !== last) { if (p.sim.goal === 'cab' && p.sim.byId('big').broken) back = true; last = p.sim.goal; log(`${p.sim.t.toFixed(0).padStart(3)} s  goal ${last}  big door ${p.sim.byId('big').broken ? 'open' : 'shut'}`); } };
  p.play(walkthrough);
  return back ? 'with the big door already broken the hum leads back to the crane cab' : null;
}

// Moon pool: diving in at once. The script that opened the doors is still talking and takes the goal back up.
export async function moonpool_goal_goes_back(log) {
  const { alone } = await walks('moonpool'), p = new Player('moonpool', { profile: { powers: ['thread', 'surge', 'dim', 'chorus'] } });
  p.play(alone, (it) => it[0] === 'goto' && it[2] === 50);
  p.do('goto', 126, 45); log(`in the sea: goal ${p.sim.goal}`); p.wait(8); log(`8 s later: goal ${p.sim.goal}, objective ${p.sim.objective}`);
  return p.sim.goal === 'g.pool' ? 'the hum leads back up to the pool' : null;
}

// The crowd under water, when the body goes up again.
export async function moonpool_crowd_under_hull(log) {
  const { walkthrough } = await walks('moonpool'), p = new Player('moonpool', { profile: { powers: ['thread', 'surge', 'dim', 'chorus'] } });
  p.play(walkthrough, (it) => it[0] === 'pick' && it[1] === 'mem.stool'); p.try('wait', 'flag:open', 20);
  p.try('goto', 126, 48); p.wait(10); p.try('goto', 112, 24); p.wait(8);
  const hosts = p.sim.hosts(), turns = new Map(hosts.map((h) => [h, 0])); let face = new Map(hosts.map((h) => [h, h.face]));
  for (let t = 0; t < 5; t += DT) { p.step(); for (const h of hosts) if (face.get(h) !== h.face) { face.set(h, h.face); turns.set(h, turns.get(h) + 1); } }
  const here = hosts.filter((h) => Math.abs(h.x - 119.3) < 0.6 && Math.abs(h.y - 38) < 0.6), most = Math.max(...turns.values());
  log(`${here.length} of ${hosts.length} people are in one spot at (119.3, 38), the busiest turns round ${(most / 5).toFixed(0)} times a second`);
  p.try('goto', 126, 48); p.wait(10); log(`body back down for 10 s: ${p.sim.hosts().filter((h) => h.y > 39).length} follow again`);
  return here.length > 5 ? 'the whole crowd piles up shaking under the edge of the hull' : null;
}

// A nest gives lights without end: shed, be healed, shed again.
export async function nest_light_farm(log) {
  const p = new Player('quarters'); p.try('grab', 'laundryVent'); p.do('goto', 'nest1'); p.wait(1);
  const eggs = () => p.sim.pickups.filter((q) => q.kind === 'egg' && q.id !== 'pantryEgg').length, t = p.sim.t, m = p.sim.creature.mass;
  for (let i = 0; i < 40; i++) { p.step(p.bot.base({ shed: true })); p.step(p.bot.base({})); }
  log(`mass ${m}; 40 presses of shed on the nest (${(p.sim.t - t).toFixed(1)} s): ${eggs()} eggs, mass ${p.sim.creature.mass}`);
  p.do('goto', 18, 32); p.do('goto', 'nest1'); p.wait(2); log(`left and came back: mass ${p.sim.creature.mass}, ${eggs()} eggs to spare`);
  return p.sim.creature.mass >= 8 ? 'full size within seconds, on any nest' : null;
}
// ... and nobody can be killed on one.
export async function nest_immortal(log) {
  const { walkthrough } = await walks('engine'), p = new Player('engine', { profile: { powers: ['thread'] } });
  p.play(walkthrough, (it) => it[0] === 'surge' && it[1] === 'tunnelBoards'); p.do('surge', 'tunnelBoards'); p.try('shed', 5); p.try('goto', 113, 44);
  let hurt = 0, low = 99; const d = p.sim.stats.deaths;
  for (let t = 0; t < 40; t += DT) { const c = p.sim.creature; p.step(p.bot.base({ mx: (113.5 - c.x) * 2, my: (44 - c.y) * 2 })); for (const e of p.sim.events) if (e.type === 'hurt') hurt += e.amount; low = Math.min(low, p.sim.creature.mass); }
  log(`40 s on nest6 in the fire of the tunnel guard: ${hurt.toFixed(1)} lights of damage, lowest mass ${low}, deaths ${p.sim.stats.deaths - d}`);
  return hurt > 8 && low >= 4 ? 'damage does nothing on a nest' : null;
}

// Someone let go of alive in a duct one tile high.
export async function person_in_low_duct(log) {
  const p = new Player('hold', { profile: { powers: ['thread', 'surge'] } });
  for (const it of [['goto', 'shaft'], ['goto', 22, 30], ['goto', 30, 35], ['goto', 45, 32], ['goto', 53, 34, { dim: true }], ['grab', 'a0'], ['goto', 'n2'], ['goto', 70, 16], ['grab', 'g2'], ['goto', 73, 16], ['grab', 'ottilie']]) p.try(...it);
  const h = p.sim.byId('ottilie');
  for (let i = 0; i < 240; i++) { const c = p.sim.creature; p.step(p.bot.base({ grab: true, ax: c.x + 3.2, ay: c.y, mx: c.x > 64 ? -0.35 : 0 })); }
  p.do('drop'); p.try('goto', 59, 16); p.wait(30);
  const c = Math.floor(h.x), head = Math.floor(h.y - h.h + 0.1);
  log(`30 s later: ${h.alive ? 'alive' : 'dead'}, ${h.state}/${h.pose} at (${h.x.toFixed(1)}, ${h.y.toFixed(1)}), head in tile (${c}, ${head}) which is ${p.sim.grid.solid(c, head) ? 'solid steel' : 'free'}`);
  return h.alive && p.sim.grid.solid(c, head) ? 'stands in the ceiling for the rest of the deck' : null;
}

// Weather: the edge of the map holds the body, so it can hang from the sky.
export async function sky_ceiling(log) {
  const p = new Player('weather', { profile: { powers: ['thread', 'surge', 'dim'] } }), c = p.sim.creature;
  p.try('goto', 'n1'); p.try('goto', 14, 27); p.try('goto', 37, 9);
  for (let i = 0; i < 20; i++) p.step(p.bot.base({ my: -1 }));
  for (let i = 0; i < 30; i++) p.step(p.bot.base({ my: -1, surge: i < 4 }));
  p.wait(3); log(`one surge up from the mast, then 3 s of rest: y ${c.y.toFixed(2)}, grip ${c.grip.toFixed(2)}`); const y = c.y;
  for (let i = 0; i < 900 && c.x < 125; i++) p.step(p.bot.base({ mx: 1, my: -0.2 }));
  log(`stick to the right: x ${c.x.toFixed(0)}, y ${c.y.toFixed(1)} at ${p.sim.t.toFixed(0)} s, ${p.sim.stats.deaths} deaths. The hatch, the holds, the sea and the barricade are behind it`);
  return y < 1 && c.x > 120 ? 'rests on the top edge of the map in open sky and crawls along it over the whole deck' : null;
}

// Between two jets of steam: "step out of the way" of the one is a step into the other.
export async function shaking_between_jets(log) {
  const sim = createSim(level('engine'), { profile: { powers: ['thread'] } }), h = sim.byId('arul');
  Object.assign(h, { x: 26, y: 38, state: 'cower', was: 'cower', timer: 60, home: { x: 26, y: 38, face: 1 } });
  let n = 0, f = h.face; for (let t = 0; t < 5; t += DT) { sim.step({ mx: 0, my: 0, ax: 5, ay: 3 }); if (h.face !== f) { f = h.face; n++; } }
  log(`put at (26, 38) in the valve cell, frightened: turns round ${(n / 5).toFixed(0)} times a second (seen in play: explore.mjs engine --seeds 10,10)`);
  return n > 20 ? 'someone cowering between two jets shakes on the spot' : null;
}

// Dying while eating.
export async function death_while_eating(log) {
  const p = new Player('tank'); for (const it of [['goto', 'mCrack'], ['wait', 'flag:freed'], ['wait', 1.5]]) p.try(...it);
  const s = p.sim, cr = s.creature, h = s.byId('jiayi'); p.try('grab', 'jiayi');
  for (let i = 0; i < 120 && !cr.eating; i++) p.step(p.bot.base({ grab: true, ax: cr.x, ay: cr.y }));
  if (!cr.eating) { log('never got to the meal'); return null; }
  const { hurtCreature } = await import('../../src/sim/creature.js'); for (let i = 0; i < 20 && cr.alive; i++) { s.invulnerable = 0; hurtCreature(s, 1, 'bullet'); }
  const y = h.y; p.wait(1); log(`1 s after the death: held ${h.held}, thrown ${h.thrown}, fell ${(h.y - y).toFixed(2)} tiles`);
  return h.held && !h.thrown && Math.abs(h.y - y) < 0.01 ? 'the half eaten person hangs in the air until the respawn' : null;
}

// Eating the crowd at the open pool counts as letting them go.
export async function moonpool_eaten_is_released(log) {
  const { walkthrough } = await walks('moonpool'), p = new Player('moonpool', { profile: { powers: ['thread', 'surge', 'dim', 'chorus'] } });
  p.play(walkthrough, (it) => it[0] === 'pick' && it[1] === 'mem.stool'); p.try('wait', 'flag:open', 20); p.wait(8); p.try('goto', 114, 24);
  const n = p.sim.hosts().length, ate = p.sim.stats.eaten, dead = p.sim.stats.killed;
  for (let i = 0; i < 60 && p.sim.hosts().length; i++) p.try('eat', p.sim.hosts()[0].id);
  const alive = p.sim.humans.filter((h) => h.alive && !h.gone).length;
  log(`${n} minds held; then eaten ${p.sim.stats.eaten - ate}, killed ${p.sim.stats.killed - dead}, let go alive ${p.sim.stats.freed}, anybody alive on the deck ${alive}`);
  p.try('goto', 126, 50); p.try('goto', 116, 72); p.try('goto', 122, 98); p.wait(8);
  const got = Object.keys(p.sim.flags).filter((f) => /^ending/.test(f));
  log(`"hands.let" said ${p.heard('hands.let')} times, ending ${got}`);
  return got.includes('ending.release') && !p.sim.stats.freed ? 'nobody was let go alive, and the card is the one for letting go' : null;
}

// The card after a deck: letting go is counted by the time, not by the person.
export async function let_go_count(log) {
  const p = new Player('quarters'); p.try('grab', 'laundryVent'); p.do('goto', 'nest1'); p.try('grab', 'linenIn'); p.try('grab', 'linenVent');
  for (let i = 0; i < 4; i++) { p.try('thread', 'linen'); p.try('release'); p.wait(3); }
  p.try('eat', 'linen');
  const { spared, eaten } = p.sim.stats; log(`one person worn four times, then eaten: "let go" ${spared}, "taken" ${eaten}`);
  return spared > 1 ? 'the card says four let go; nobody was' : null;
}
// Deaths are forgotten by Continue.
export async function deaths_forgotten(log) {
  const p = new Player('tank'); p.try('goto', 'mCrack'); p.try('wait', 'flag:freed');
  const { hurtCreature } = await import('../../src/sim/creature.js');
  for (let i = 0; i < 400 && !p.sim.stats.deaths; i++) { p.sim.invulnerable = 0; hurtCreature(p.sim, 1, 'bullet'); }
  p.wait(3); p.try('goto', 'mCrack'); p.try('wait', 'flag:freed'); p.try('grab', 'vent1'); p.try('goto', 'nest1'); p.wait(1);
  const s = reload(p.sim); log(`deaths before closing the tab ${p.sim.stats.deaths}, in the checkpoint ${p.sim.saved.stats.deaths}, after Continue ${s.stats.deaths}`);
  return s.stats.deaths < p.sim.stats.deaths ? 'the tally starts from the arrival on the deck' : null;
}

// People on the catwalk over the pool when the body dives: both edges are equally near, for ever.
export async function moonpool_shaking_on_catwalk(log) {
  const { led } = await walks('moonpool'), p = new Player('moonpool', { profile: { powers: ['thread', 'surge', 'dim', 'chorus'] } });
  p.play(led, (it) => it[0] === 'goto' && it[2] === 72);
  const left = p.sim.hosts().filter((h) => h.y < 22), turns = new Map(left.map((h) => [h, 0])), face = new Map(left.map((h) => [h, h.face]));
  for (let t = 0; t < 10; t += DT) { p.step(); for (const h of left) if (face.get(h) !== h.face) { face.set(h, h.face); turns.set(h, turns.get(h) + 1); } }
  for (const h of left) log(`${h.id} at (${h.x.toFixed(2)}, ${h.y.toFixed(1)}), ${(turns.get(h) / 10).toFixed(0)} turns a second`);
  return left.some((h) => turns.get(h) > 100 && h.y < 22) ? 'they shake in the middle of the bridge and never come down' : null;
}

// A worn person at the foot or the head of a ladder cannot hop: the feet are put back on the floor line in every step.
export async function no_hop_beside_ladder(log) {
  const sim = createSim(level('engine'), { profile: { powers: ['thread'] } }), h = sim.byId('boilerGuard');
  sim.assist.noDamage = true; for (const o of sim.humans) if (o !== h) o.gone = true;
  sim.takeHost(h); Object.assign(h, { x: 120, y: 15, vx: 0, vy: 0, stun: 0 });
  let up = 15; const at = [];
  for (let i = 0; i < 600; i++) { Object.assign(sim.creature, { x: h.x, y: h.y - 0.9 }); sim.step({ mx: 1, my: 0, ax: h.x + 5, ay: h.y - 1 }); up = Math.min(up, h.y); if (i % 120 === 119) at.push(h.x.toFixed(1)); }
  log(`the boiler guard on the gantry, stick held to the right for 10 s: x ${at.join(', ')}; two fuel drums and the ladder at x 123. Highest the feet got: ${(15 - up).toFixed(2)} tiles (a drum is 0.94)`);
  return h.x < 124 ? 'stuck for good in front of a crate that should be climbed' : null;
}

// The same steam and a guard who fights: from 9 tiles on he steps forward into it, below 9 he steps out of it.
export async function guard_shaking_at_jet(log) {
  const sim = createSim(level('engine'), { profile: { powers: ['thread'] } }), h = sim.byId('steamGuard'), cr = sim.creature; sim.assist.noDamage = true;
  if (!h) { log('no such guard on this deck'); return null; }
  Object.assign(h, { x: 35.2, y: 27, face: -1, state: 'attack', was: 'attack', alert: 1, wary: 1, lastSeen: { x: 26.3, y: 24.3 } });
  let n = 0, f = h.face; for (let t = 0; t < 6; t += DT) { Object.assign(cr, { x: 26.3, y: 24.3, vx: 0, vy: 0 }); sim.step({ mx: 0, my: 0, ax: 30, ay: 24 }); if (h.face !== f) { f = h.face; n++; } }
  log(`steam guard at the jet by the heavy hatch, body 9 tiles away: turns round ${(n / 6).toFixed(1)} times a second (seen in play: explore.mjs engine --seeds 220,220 at 36 s)`);
  return n > 20 ? 'he flickers left and right in the middle of a fight' : null;
}
