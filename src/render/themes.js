import { WALL } from './bake.js';

// Palette, wall treatment, structure and automatic furniture of each deck. Colours are linear albedo.
// low/high: wall below and above the dado line `dado` (units above the floor; 0 = none).
const BASE = {
  low: { wall: WALL.FRAMES, color: [0.13, 0.17, 0.19] }, high: { wall: WALL.CORR, color: [0.17, 0.21, 0.23] }, dado: 0, cap: [0.3, 0.2, 0.08],
  rust: 0.6, floor: [0.16, 0.17, 0.18], floorKind: 'tread', side: [0.14, 0.17, 0.19], rib: [0.12, 0.15, 0.17], ribEvery: 4, beam: true,
  pipes: [[0.28, 0.3, 0.3], [0.25, 0.1, 0.05], [0.08, 0.16, 0.2]], trim: [0.45, 0.3, 0.05], haze: 1, wet: 0.5, sway: 0.5, outside: 'storm', wood: [0.2, 0.11, 0.05],
  grade: { lift: [0, 0, 0], gain: [1, 1, 1], sat: 1.0 },
  dress: ['crates', 'barrels', 'cylinders', 'locker', 'vpipes', 'valves'], hang: ['chain', 'hook', 'wires'], wall: ['gauges', 'fusebox', 'hose', 'sign', 'stain', 'louver'], signs: ['04', 'B2', 'MIND YOUR HEAD', 'KEEP CLEAR'],
};
const theme = (more) => ({ ...BASE, ...more });

export const THEMES = {
  lab: theme({
    low: { wall: WALL.TILES, color: [0.24, 0.36, 0.32] }, high: { wall: WALL.PLATES, color: [0.27, 0.32, 0.29] }, dado: 2.05, cap: [0.05, 0.13, 0.12], rust: 0.35,
    floor: [0.2, 0.23, 0.22], floorKind: 'smooth', side: [0.22, 0.27, 0.25], rib: [0.17, 0.21, 0.2], pipes: [[0.4, 0.42, 0.39], [0.1, 0.28, 0.25], [0.45, 0.4, 0.12]], trim: [0.55, 0.42, 0.05], wet: 0.75, haze: 0.8,
    dress: ['tank', 'locker', 'cylinders', 'counter', 'shelf', 'trolley', 'rack', 'sink', 'autopsy'], hang: ['wires', 'hook'], wall: ['gauges', 'cross', 'fusebox', 'sign', 'louver', 'clock', 'whiteboard'], signs: ['WET LAB', 'BAY 3', 'NO ENTRY', 'SAMPLES', '01', 'WASH HANDS'],
  }),
  quarters: theme({
    low: { wall: WALL.BOARDS, color: [0.3, 0.16, 0.075] }, high: { wall: WALL.MOULDED, color: [0.42, 0.36, 0.24] }, dado: 1.45, cap: [0.24, 0.12, 0.05], rust: 0.25,
    floor: [0.16, 0.085, 0.045], floorKind: 'wood', side: [0.3, 0.25, 0.17], rib: [0.32, 0.27, 0.18], ribEvery: 5, pipes: [[0.45, 0.4, 0.28], [0.35, 0.2, 0.1], [0.4, 0.35, 0.25]], trim: [0.3, 0.05, 0.04], wet: 0.25, haze: 0.8, sway: 0.7,
    dress: ['bunk', 'locker', 'table', 'cabinet', 'bookshelf', 'chair', 'boots'], hang: ['laundry', 'hammock'], wall: ['porthole', 'photos', 'poster', 'calendar', 'mirror', 'sign', 'towel', 'lifering'], signs: ['MESS', 'QUIET PLEASE', 'CABIN 12', 'BOOTS OFF', 'C DECK'],
  }),
  engine: theme({
    low: { wall: WALL.PLATES, color: [0.11, 0.16, 0.13] }, high: { wall: WALL.FRAMES, color: [0.2, 0.09, 0.06] }, dado: 1.8, cap: [0.5, 0.33, 0.03], rust: 0.9,
    floor: [0.17, 0.15, 0.13], side: [0.17, 0.1, 0.07], rib: [0.17, 0.075, 0.05], ribEvery: 3, pipes: [[0.3, 0.27, 0.22], [0.35, 0.08, 0.04], [0.42, 0.28, 0.12]], trim: [0.6, 0.4, 0.03], wet: 0.45, haze: 1.8,
    dress: ['engine', 'boiler', 'pump', 'generator', 'vpipes', 'flywheel', 'cylinders', 'valves'], hang: ['chain', 'hook', 'wires', 'chain'], wall: ['gauges', 'valves', 'fan', 'fusebox', 'louver', 'sign', 'stripes'], signs: ['HOT', 'NO 2 BOILER', 'EAR PROTECTION', 'OIL', 'STAND CLEAR'],
  }),
  hold: theme({
    low: { wall: WALL.FRAMES, color: [0.13, 0.17, 0.18] }, high: { wall: WALL.CORR, color: [0.14, 0.19, 0.21] }, dado: 3, cap: [0.32, 0.2, 0.03], rust: 1, haze: 1.5, wet: 0.7,
    dress: ['container', 'crates', 'cargo', 'barrels', 'crates', 'vpipes'], hang: ['chain', 'net', 'hook', 'chain'], wall: ['stripes', 'sign', 'fusebox', 'hose', 'number', 'stain'], signs: ['HOLD 2', 'MAX 12 T', '07', 'KEEP DRY', 'STOW LOW'],
  }),
  weather: theme({
    low: { wall: WALL.PLATES, color: [0.06, 0.1, 0.13] }, high: { wall: WALL.PLATES, color: [0.42, 0.43, 0.4] }, dado: 1.2, cap: [0.25, 0.05, 0.03], rust: 1, side: [0.3, 0.31, 0.29], rib: [0.36, 0.37, 0.34],
    floor: [0.12, 0.14, 0.13], pipes: [[0.4, 0.4, 0.36], [0.35, 0.07, 0.03], [0.4, 0.4, 0.36]], trim: [0.6, 0.4, 0.03], wet: 1, haze: 1.2, sway: 1,
    dress: ['crates', 'locker', 'barrels', 'vpipes', 'winch'], hang: ['chain', 'hook', 'wires'], wall: ['porthole', 'lifering', 'hose', 'sign', 'louver', 'axe', 'stain'], signs: ['DECK 5', 'LIFE JACKETS', 'DANGER', 'PERPETUA'],
  }),
  bridge: theme({
    low: { wall: WALL.BOARDS, color: [0.2, 0.085, 0.04] }, high: { wall: WALL.MOULDED, color: [0.10, 0.165, 0.15] }, dado: 1.3, cap: [0.5, 0.34, 0.12], rust: 0.2,
    floor: [0.13, 0.07, 0.04], floorKind: 'wood', side: [0.13, 0.11, 0.08], rib: [0.22, 0.12, 0.06], ribEvery: 5, pipes: [[0.45, 0.3, 0.12], [0.14, 0.15, 0.14], [0.4, 0.28, 0.12]], trim: [0.5, 0.34, 0.12], wet: 0.35, haze: 0.9, sway: 1,
    dress: ['console', 'rack', 'chart', 'bookshelf', 'cabinet', 'telegraph', 'console'], hang: ['wires', 'shipbell'], wall: ['window', 'gauges', 'clock', 'map', 'screen', 'photo', 'sign'], signs: ['BRIDGE', 'CHART ROOM', 'RADIO', 'MASTER'],
  }),
  moonpool: theme({
    low: { wall: WALL.FRAMES, color: [0.2, 0.25, 0.26] }, high: { wall: WALL.PLATES, color: [0.3, 0.36, 0.36] }, dado: 3, cap: [0.5, 0.36, 0.04], rust: 0.55, side: [0.2, 0.25, 0.26], rib: [0.2, 0.25, 0.26],
    floor: [0.17, 0.19, 0.2], pipes: [[0.4, 0.44, 0.44], [0.45, 0.32, 0.05], [0.1, 0.2, 0.22]], trim: [0.6, 0.42, 0.04], wet: 0.9, haze: 1.6, outside: 'deep', seabed: 40, // solid tiles below this row are the bottom of the sea, not the ship
    dress: ['suitrack', 'winch', 'cylinders', 'rack', 'pump', 'bell', 'locker'], hang: ['chain', 'hook', 'chain', 'wires'], wall: ['gauges', 'stripes', 'sign', 'number', 'screen', 'lifering', 'hose'], signs: ['MOON POOL', 'DIVE CONTROL', '7', 'POOL DOORS', 'ALL HANDS'],
  }),
  trench: theme({
    low: { wall: WALL.ROCK, color: [0.1, 0.12, 0.14] }, high: { wall: WALL.ROCK, color: [0.1, 0.12, 0.14] }, dado: 0, rust: 0, rock: true, side: [0.09, 0.1, 0.12], floor: [0.13, 0.14, 0.14], floorKind: 'rock', ribEvery: 0, beam: false, pipes: [], wet: 0, haze: 2, sway: 0.2, outside: 'deep',
    dress: ['rocks', 'rocks', 'kelp', 'vents', 'bones'], hang: ['kelp'], wall: [], signs: [],
  }),
};
export const themeOf = (level) => THEMES[level.theme] || THEMES.hold;
