// How loud every effect is meant to be (LUFS, loudest 0.4 s, up close) and how many takes of it exist.
// Balance lives here and nowhere else. `lo` takes are dark sounds kept at a lower sample rate to save memory.
const HI = 24000, LO = 22050, DARK = 16000;
const row = (loud, takes, rate = HI, more = {}) => ({ loud, takes, rate, ...more });
const loop = (loud, rate = HI) => row(loud, 1, rate, { loop: true });

export const CATALOG = {
  // The creature. First the things heard in the first ten seconds.
  grip: row(-35, 7), whip: row(-28, 4), grab: row(-21, 4), slither: loop(-37, LO), hum: row(-23, 2, LO), throw: row(-23, 3), drop: row(-31, 3), eat_start: row(-22, 2), eat: row(-16.5, 3, DARK), squelch: row(-26, 3),
  light_lose: row(-21, 3, LO), hurt_bullet: row(-19, 3), hurt_fire: row(-21, 2), hurt_blast: row(-16, 2), surge: row(-17, 3), dim_on: row(-26, 2, LO), dim_off: row(-27, 2, LO), shed: row(-25, 2, LO), wisp: row(-25, 2, LO), egg: row(-25, 2, LO), memory: row(-23, 1),
  thread_start: row(-26, 2), thread_fail: row(-29, 2), thread_in: row(-17, 2, DARK), thread_out: row(-22, 2), nest_wake: row(-19, 1, DARK), checkpoint: row(-27, 1, LO), death: row(-14, 1), respawn: row(-21, 1, LO), give: row(-19, 1, LO), swim: loop(-34, LO), burn: loop(-25),
  // Impacts and breakage.
  slam_small: row(-23, 4, DARK), slam_mid: row(-17, 3), slam_big: row(-12.5, 3), slam_body: row(-18, 4, LO), fall_body: row(-22, 3), lamp_break: row(-20, 4), glass_smash: row(-16, 2), wood_smash: row(-15, 3), metal_tear: row(-14, 2), grate_break: row(-17, 2), strain: row(-20, 2, LO),
  crate_smash: row(-20, 3), bottle_smash: row(-23, 3), monitor_smash: row(-20, 2), prop_wood: row(-25, 4, LO), prop_metal: row(-24, 3), prop_tin: row(-26, 3), prop_glass: row(-28, 2), prop_soft: row(-27, 3, LO), hit_body: row(-22, 4, LO), swing: row(-28, 2, LO),
  // People and their machines.
  footstep_steel: row(-32, 5), footstep_wood: row(-32, 5, LO), footstep_wet: row(-32, 5), climb: row(-33, 4), pistol: row(-14, 3), carbine: row(-13, 4), ricochet: row(-25, 4), lamp_flicker: row(-34, 3),
  door_slide: row(-26, 2), door_clear: row(-26, 2), door_heavy: row(-18, 1), door_bulk: row(-16, 1, DARK), door_plank: row(-24, 2, LO), door_grate: row(-22, 2), lever: row(-23, 2), panel: row(-27, 2), valve: row(-24, 2), breaker: row(-18, 1), radio: row(-28, 2, LO), refuse: row(-29, 2, LO),
  flame_on: row(-21, 2), steam: row(-26, 2), explode: row(-9.5, 2), splash_small: row(-25, 3), splash_big: row(-18, 2), flood: row(-18, 1, LO), thunder: row(-17, 2, DARK),
  alarm: loop(-27, LO), flame_loop: loop(-26, LO), steam_loop: loop(-32), crane_loop: loop(-29, LO), arc_loop: loop(-36),
  // The ship talking to itself.
  hull_groan: row(-26, 3, DARK), hull_knock: row(-28, 3, DARK), pipe_tick: row(-35, 3), drip: row(-35, 4), chain: row(-33, 2), buoy_bell: row(-35, 1), creak_wood: row(-31, 3, LO),
  // Played by the score.
  piston: row(-19, 3, DARK), piston_off: row(-24, 3, DARK), engine_die: row(-13, 1, DARK), engine_start: row(-18, 1, DARK), pound: row(-21.5, 3, DARK), pound_soft: row(-25, 3, DARK), heart: row(-24, 2, DARK),
};

export const VOICE_LOUD = { run: -17, held: -18, short: -21, gasp: -27, groan: -24, grunt: -22, smothered: -23, breath_in: -34, breath_out: -34, whisper: -25, mutter: -27, plain: -25, shout: -20 };
