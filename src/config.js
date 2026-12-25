// Shared numbers. Tuning lives here so that every layer agrees on it.
export const DT = 1 / 60;

export const TILE = { AIR: 0, SOLID: 1, PLATFORM: 2, LADDER: 3, LADDER_TOP: 4, NARROW: 5 };
export const BACK = { ROOM: 0, SKY: 1, GRATING: 2, DUCT: 3 };
export const TILE_CHARS = {
  '#': [TILE.SOLID, BACK.ROOM], '.': [TILE.AIR, BACK.ROOM], '~': [TILE.AIR, BACK.SKY], ' ': [TILE.AIR, BACK.SKY],
  '=': [TILE.PLATFORM, BACK.ROOM], 'H': [TILE.LADDER, BACK.ROOM], 'h': [TILE.LADDER_TOP, BACK.ROOM],
  'n': [TILE.NARROW, BACK.DUCT], '%': [TILE.AIR, BACK.GRATING], ',': [TILE.AIR, BACK.DUCT],
};

export const CREATURE = {
  maxMass: 12, startMass: 3, narrowMass: 4, heavyMass: 6,
  radius: 0.42, speed: 11, swimSpeed: 13, accel: 15, stop: 18, gravity: 24, airControl: 7, fallMax: 18,
  gripRange: 3.6, gripRangePerMass: 0.12,
  reach: 6.5, reachPerMass: 0.25, holdForce: 60, throwSpeed: 24,
  eatRange: 1.0, eatTime: 0.7, threadRange: 9, threadTime: 0.55, threadLeash: 26,
  surgeTime: 0.2, surgeSpeed: 30, surgeCost: 0.34, energyRegen: 0.3, dimDrain: 0.16,
  lightHp: 1, wispTime: 6,
};

export const HUMAN = {
  w: 0.6, h: 1.75, walk: 1.9, run: 5.0, climb: 2.6, gravity: 30, jumpDown: 4,
  sightLit: 15, sightDark: 2.6, fov: 1.1, hearing: 10,
};

// The colours of the two sides. Warm is theirs, cold is ours.
export const PALETTE = {
  tungsten: [1.0, 0.72, 0.42], sodium: [1.0, 0.55, 0.18], tube: [0.78, 1.0, 0.86], alarm: [1.0, 0.13, 0.08],
  arc: [1.0, 0.96, 0.86], screen: [0.35, 1.0, 0.6], cold: [0.25, 0.85, 1.0], violet: [0.55, 0.4, 1.0], ghost: [0.8, 0.95, 1.0],
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
