import { drawMap, mark, zone, door, human, prop, lamp, deco, device } from './draw.js';
import { cast } from './cast.js';

// Deck 3, Engine Room. Everything hangs round one tall hall with the engine in it.
//
//   store (3-22) # workshop (25-43) ----- gantry y14 -- [ control cabin 67-81 ] -- gantry ---- boiler room (104-140)
//                    | planked hatch         ENGINE HALL (46-100)                                  valve B, far end
//   steam passage (6-43) ---- heavy hatch --> three cylinders, pistons
//      | shaft                                                                 |
//   valve cell A (22-32) over the sump (5-34)              hall floor y46 --> shaft tunnel (104-140) --> exit under water
const W = 146, H = 57;
const RED = [1, 0.36, 0.14], HOT = [1, 0.62, 0.3];
const d = drawMap(W, H);

// Way in, and a store that somebody has boarded up.
d.box(3, 1, 7, 9).box(3, 9, 22, 17).box(14, 9, 22, 11, '#').box(3, 15, 6, 17, '#').box(22, 13, 25, 17);
// Workshop: a pit with a loft.
d.box(25, 7, 43, 17).box(25, 7, 29, 9, '#').walk(34, 43, 12).ladder(35, 12, 17).box(43, 14, 46, 17).box(27, 17, 30, 22).walk(27, 30, 17);
d.box(38, 3, 52, 5, ',').box(38, 5, 40, 7, ',').box(50, 3, 52, 8, ',').box(43, 1, 48, 3, ',');
// Steam passage.
d.box(6, 22, 43, 27).box(12, 22, 15, 23, '#').box(20, 22, 26, 23, '#').box(33, 22, 36, 23, '#').box(43, 23, 46, 27).box(6, 27, 9, 32).ladder(6, 27, 38);
// The sump, a ledge, and the cell with the first fuel valve.
d.box(5, 31, 34, 46).box(9, 38, 34, 40, '#').box(9, 31, 20, 32, '#').box(21, 31, 34, 39, '#').box(22, 33, 32, 38).box(21, 35, 22, 38).box(30, 27, 31, 33, 'n').box(28, 38, 30, 40).walk(28, 30, 38).walk(5, 9, 38);
d.box(12, 43, 17, 46, '#').box(25, 44, 34, 46, '#').box(34, 41, 46, 44);
// Engine hall.
d.box(46, 8, 100, 46).box(55, 42, 91, 46, '#').box(57, 26, 65, 29, '#').box(69, 26, 77, 29, '#').box(81, 26, 89, 29, '#').box(46, 8, 49, 10, '#').box(94, 8, 100, 9, '#');
d.walk(46, 57, 17).walk(46, 66, 14).walk(82, 100, 14).walk(46, 57, 27).walk(89, 100, 27).walk(92, 100, 36).walk(46, 53, 36);
d.ladder(54, 14, 17).ladder(48, 17, 27).ladder(51, 27, 36).ladder(47, 36, 46).ladder(97, 14, 27).ladder(93, 27, 36).ladder(98, 36, 46);
// Control cabin hung under the deck, with a glass floor to look at the engine.
d.box(66, 8, 82, 15, '#').box(67, 9, 81, 14).box(66, 11, 67, 14).box(81, 11, 82, 14).box(72, 14, 76, 15);
// Boiler room, and the vent into it.
d.box(100, 23, 104, 27).box(104, 10, 140, 27).box(113, 23, 121, 27, '#').box(126, 23, 134, 27, '#').box(115, 10, 119, 15, '#').walk(104, 115, 15).walk(119, 140, 15);
d.box(115, 12, 119, 14, ',').ladder(109, 15, 27).ladder(123, 15, 27).ladder(137, 15, 27);
d.box(96, 4, 112, 6, ',').box(96, 6, 98, 9, ',').box(108, 6, 110, 10, ',').box(101, 2, 105, 4, ',');
// Oil store under the boilers.
d.box(100, 33, 104, 36).box(104, 30, 126, 36).box(104, 30, 110, 32, '#').box(119, 34, 126, 36, '#').box(121, 27, 123, 30).walk(121, 123, 27);
// Shaft tunnel and the hole at the end of it.
d.box(100, 41, 104, 46).box(104, 40, 141, 47).box(104, 46, 141, 47, '#').box(112, 40, 115, 42, '#').box(124, 40, 128, 42, '#').box(134, 46, 141, 56);

// The lamps go out one after the other.
const oneByOne = (ids, gap) => ids.flatMap((id) => [['die', id], ['wait', gap]]);

export default {
  id: 'engine', deck: 3, name: 'Engine Room', theme: 'engine', floorMass: 5, startMass: 5, maxMass: 9, unlock: ['reach', 'hum', 'thread'],
  ambient: [0.03, 0.012, 0.008], look: { dress: 0.9, haze: 1.6 },
  map: d.rows(), legend: {},
  waters: [{ id: 'sump', x0: 5, y0: 38, x1: 34, y1: 46, level: 44 }, { id: 'hallSea', x0: 46, y0: 36, x1: 104, y1: 46, level: 46 }, { id: 'tunnelSea', x0: 104, y0: 40, x1: 141, y1: 56, level: 49 }],
  entities: [
    // ---- store: learn to surge ----
    { type: 'spawn', x: 5, y: 3 }, { type: 'nest', id: 'nest1', x: 9, y: 12 }, zone('zStore', 3, 9, 22, 17), door('boards', 'plank', 23, 13, 24, 17), mark('mBoards', 21, 15),
    lamp('storeLamp', 'cage', 17.5, 11.4, { r: 6.5 }), prop('crate', 11, 17), prop('crate', 12.1, 17), prop('barrel', 8, 17), prop('toolbox', 19, 17), prop('extinguisher', 21.4, 17),
    deco('shelf', 9.5, 17, 4, 3), deco('crates', 15.5, 17, 3, 2), deco('sign', 18.5, 13, 3, 1, { text: 'KEEP SHUT' }), deco('chain', 12, 13, 1, 4), deco('cylinders', 4.5, 15, 2, 2),
    // ---- workshop: the torch ----
    zone('zWork', 25, 7, 43, 17), lamp('workLamp', 'bulb', 36.4, 7.4, { r: 7, circuit: 'main' }), lamp('workLow', 'cage', 41.6, 12.6, { r: 5.5, circuit: 'main' }), cast('desta', 33, 17, { patrol: ['w1', 'w2'], face: 1 }), mark('w1', 31.5, 16.5), mark('w2', 41, 16.5),
    door('floorBoards', 'plank', 27, 17, 30, 18), door('workDoor', 'slide', 44, 14, 45, 17), door('workVent', 'grate', 38, 6, 40, 7), prop('fuel', 37.4, 17), prop('gascan', 39.4, 12), prop('toolbox', 41.6, 12), prop('crate', 32, 17), prop('chair', 42.2, 17), mark('mFloor', 28.5, 19),
    deco('desk', 34, 17, 2, 1), deco('cylinders', 36.4, 17, 2, 2), deco('shelf', 38, 12, 3, 2), deco('hook', 32, 11, 1, 4), deco('chain', 30.4, 10, 1, 3), deco('stripes', 28.5, 17, 3, 1), deco('fusebox', 42, 10), deco('sign', 36.4, 10, 3, 1, { text: 'MASKS ON' }),
    { type: 'nest', id: 'nest2', x: 45.5, y: 2 },
    // ---- steam passage ----
    zone('zSteam', 6, 22, 43, 27), { type: 'steam', id: 'jetA', x: 24, y: 23, dir: 'down', len: 4, on: 1.2, off: 2 }, { type: 'steam', id: 'jetB', x: 18, y: 27, dir: 'up', len: 5, on: 1.2, off: 1.8, phase: 1.4 }, { type: 'steam', id: 'jetC', x: 13.5, y: 23, dir: 'down', len: 4, on: 1.2, off: 1.8, phase: 0.4 }, { type: 'steam', id: 'jetD', x: 34.5, y: 23, dir: 'down', len: 4, on: 1.4, off: 1.8 },
    lamp('steamLamp', 'cage', 31, 22.4, { r: 6, circuit: 'main' }), lamp('steamRed', 'red', 8, 22.4, { r: 5 }), human('steamGuard', 'guard', 30, 27, { job: 'patrol', patrol: ['sg1', 'sg2'], face: -1 }), mark('sg1', 26, 26.5), mark('sg2', 32.4, 26.5), door('heavyA', 'heavy', 44, 23, 45, 27), { type: 'nest', id: 'nest3', x: 39, y: 24.5 }, zone('zHeavy', 39, 22, 44, 27), { type: 'memory', id: 'chalk', key: 'mem.chalk', x: 41.6, y: 23 }, prop('bucket', 36.8, 27), prop('crate', 16, 27),
    deco('pipes', 20, 24.6, 10, 1), deco('valves', 27, 25, 2, 2), deco('pipes', 38, 23.6, 8, 1), deco('gauge', 29, 24.4), deco('sign', 41, 24.4, 3, 1, { text: '6 MEN TO OPEN' }), deco('vpipes', 10.5, 24.5, 1, 5),
    // ---- valve cell A ----
    zone('zLedge', 9, 32, 21, 38), lamp('ledgeLamp', 'cage', 15, 32.4, { r: 6.5, circuit: 'main' }), cast('zainab', 12.5, 38, { face: 1 }), cast('arul', 17.4, 38, { face: 1 }), door('cellDoor', 'clear', 21, 35, 22, 38, { color: 'orange' }), zone('zCell', 22, 33, 32, 38),
    { type: 'steam', id: 'cellA', x: 24.6, y: 33, dir: 'down', len: 5, on: 1.5, off: 2.4, circuit: 'cell' }, { type: 'steam', id: 'cellB', x: 27.4, y: 33, dir: 'down', len: 5, on: 1.5, off: 2.4, phase: 1.2, circuit: 'cell' }, lamp('cellLamp', 'red', 30.6, 33.4, { r: 5 }), device('valve', 'valveA', 31.4, 35.6, 'fuel valve, port', [['flag', 'vA'], ['off', 'cell']], { once: true }), mark('mValveA', 30.6, 37),
    door('cellHatch', 'heavy', 28, 38, 30, 39), prop('barrel', 10, 38), prop('crate', 14.8, 38), deco('gauges', 18, 34.6, 3, 1), deco('valves', 14.6, 35, 2, 2), deco('desk', 16.4, 38, 2, 1), deco('sign', 19.4, 36, 2, 1, { text: 'FUEL P' }), deco('stool', 12, 38),
    lamp('sumpLamp', 'cage', 22, 40.4, { r: 5.5 }), prop('barrel', 14, 43), prop('fuel', 27, 44), deco('pump', 31, 44, 3, 2), deco('pipes', 22, 42, 8, 1), deco('chain', 7, 41.4, 1, 3), door('sumpGate', 'grate', 38, 41, 39, 44), { type: 'nest', id: 'nest4', x: 42.5, y: 42.5 },
    // ---- engine hall ----
    zone('zHall', 46, 8, 100, 46), door('hallVent', 'grate', 50, 7, 52, 8), lamp('hallA', 'flood', 48.4, 10.4, { aim: 1.0, r: 17, color: HOT, circuit: 'main' }), lamp('hallB', 'flood', 95.6, 9.4, { aim: 2.2, r: 17, color: HOT, circuit: 'main' }), lamp('hallC', 'cage', 55.4, 27.6, { r: 7, color: RED, circuit: 'main' }), lamp('hallD', 'cage', 90.6, 27.6, { r: 7, color: RED, circuit: 'main' }), lamp('hallE', 'red', 73, 29.4, { r: 8 }), lamp('hallG', 'cage', 69.5, 15.4, { r: 10, color: HOT, circuit: 'main' }), lamp('hallH', 'cage', 79, 15.4, { r: 10, color: HOT, circuit: 'main' }), lamp('hallI', 'cage', 61, 29.4, { r: 9, color: RED, circuit: 'main' }), lamp('hallJ', 'cage', 85, 29.4, { r: 9, color: RED, circuit: 'main' }),
    lamp('emA', 'red', 57, 14.6, { r: 7, on: false, circuit: 'emergency' }), lamp('emB', 'red', 91, 14.6, { r: 7, on: false, circuit: 'emergency' }), lamp('emC', 'red', 99.4, 40, { r: 7, on: false, circuit: 'emergency' }), lamp('emD', 'red', 46.6, 32, { r: 7, on: false, circuit: 'emergency' }),
    { type: 'mover', id: 'pistonA', x: 61, y: 24.6, w: 6, h: 2.4, to: 'pA', speed: 6, auto: true, kind: 'piston', pause: 0.15, circuit: 'pistons' }, mark('pA', 61, 20), { type: 'mover', id: 'pistonB', x: 73, y: 24.6, w: 6, h: 2.4, to: 'pB', speed: 5, auto: true, kind: 'piston', pause: 0.15, phase: 0.5, circuit: 'pistons' }, mark('pB', 73, 20), { type: 'mover', id: 'pistonC', x: 85, y: 24.6, w: 6, h: 2.4, to: 'pC', speed: 7, auto: true, kind: 'piston', pause: 0.15, phase: 1, circuit: 'pistons' }, mark('pC', 85, 20),
    cast('abel', 52, 27, { face: 1, patrol: ['ab1', 'ab2'] }), mark('ab1', 49, 26.5), mark('ab2', 54.5, 26.5), human('greaser', 'hand', 95.4, 36, { job: 'work', face: 1 }), // Without power the way out is worked by hand: a crank on each side of the hall.
    device('valve', 'crankA', 47.4, 34.4, 'TUNNEL DOOR, PORT', [['flag', 'cA'], ['shake', 0.3]], { once: true, enabled: false }), device('valve', 'crankB', 98.8, 34.4, 'TUNNEL DOOR, STARBOARD', [['flag', 'cB'], ['shake', 0.3]], { once: true, enabled: false }), mark('mCrankA', 48.6, 35), mark('mCrankB', 97, 35),
    mark('mHeart', 73, 24), mark('mLate2', 45, 16.9), mark('mLate4', 93, 46), device('alarm', 'hallAlarm', 53.6, 24.6, 'ALARM', []), mark('mLate3', 102.5, 26.9), mark('lw1', 50, 26.5), mark('lw2', 49, 35.5), mark('lw3', 55, 16.5), mark('le1', 96, 26.5), mark('le2', 94.4, 35.5),
    cast('goran', 90, 14, { patrol: ['g1', 'g2'], face: -1 }), mark('mLate', 98.5, 46), mark('r1', 92, 45.5), mark('r2', 98, 45.5), mark('g1', 85, 13.5), mark('g2', 95.6, 13.5), { type: 'nest', id: 'nest7', x: 79, y: 40.5 }, { type: 'memory', id: 'radio', key: 'mem.radio', x: 67, y: 41 }, prop('fuel', 50, 27), prop('crate', 55.6, 17), prop('barrel', 94.8, 27), prop('fuel', 99, 27), prop('crate', 48.6, 46), prop('crate', 50, 46), prop('toolbox', 94, 36), prop('gascan', 88, 14),
    deco('engine', 61, 42, 8, 13), deco('engine', 73, 42, 8, 13), deco('engine', 85, 42, 8, 13), deco('flywheel', 51, 46, 5, 5), deco('gauges', 47.4, 24, 2, 2), deco('pipes', 50, 20, 7, 1), deco('vpipes', 99, 32, 1, 8), deco('ladder', 47, 40), deco('number', 52, 40, 3, 3, { text: '3' }), deco('hose', 47.4, 34), deco('stripes', 51, 46, 6, 1), deco('barrels', 94, 46, 3, 2), deco('fan', 97, 11, 3, 3), deco('chain', 58, 13, 1, 5), deco('hook', 88.6, 12, 1, 4),
    // ---- control cabin ----
    zone('zCabin', 67, 9, 81, 14), door('cabinL', 'slide', 66, 11, 67, 14), door('cabinR', 'slide', 81, 11, 82, 14), door('glassFloor', 'glass', 72, 14, 76, 15), lamp('cabinLamp', 'bulb', 74, 9.4, { r: 6.5, circuit: 'main' }), lamp('cabinScreen', 'screen', 78.6, 11.6),
    cast('ruta', 77.4, 14, { face: -1, job: 'idle' }), human('watch', 'hand', 70, 14, { job: 'work', face: -1 }), device('lever', 'stopLever', 79.6, 12, 'stop engine', [['flag', 'stopped']], { enabled: false, once: true }), mark('mStop', 78, 13), { type: 'memory', id: 'photo', key: 'mem.photo', x: 68.4, y: 12 }, prop('chair', 77.4, 14),
    deco('console', 78.6, 14, 4, 2), deco('telegraph', 70.8, 14), deco('gauges', 69.4, 11, 3, 1), deco('photos', 74, 11, 2, 1), deco('clock', 71.6, 10.4), deco('chart', 69, 14, 2, 1),
    // ---- boiler room ----
    door('hallVentR', 'grate', 96, 8, 98, 9), door('boilerVent', 'grate', 108, 9, 110, 10), { type: 'nest', id: 'nest5', x: 103, y: 3 }, door('boilerDoor', 'slide', 101, 23, 102, 27), zone('zBoiler', 104, 10, 140, 27),
    lamp('boilA', 'cage', 106, 10.4, { r: 6.5, circuit: 'main' }), lamp('boilB', 'flood', 125.4, 10.4, { aim: 1.75, r: 15, color: HOT, circuit: 'main' }), lamp('boilC', 'cage', 139.4, 18, { r: 6, circuit: 'main' }), lamp('fireA', 'candle', 112.6, 25.6, { r: 5, color: RED, circuit: 'fires' }), lamp('fireB', 'candle', 125.6, 25.6, { r: 5, color: RED, circuit: 'fires' }), lamp('fireC', 'candle', 134.4, 25.6, { r: 5, color: RED, circuit: 'fires' }),
    { type: 'flame', id: 'doorA', x: 113, y: 25.6, dir: 'left', len: 3.4, on: 1.4, off: 2.6, circuit: 'fires' }, { type: 'flame', id: 'doorB', x: 126, y: 25.6, dir: 'left', len: 3, on: 1.4, off: 2.4, phase: 1.5, circuit: 'fires' }, { type: 'flame', id: 'doorC', x: 134, y: 25.6, dir: 'right', len: 2.4, on: 1.4, off: 2.2, phase: 0.7, circuit: 'fires' },
    human('stoker', 'burner', 123.5, 27, { job: 'patrol', patrol: ['s1', 's2'], face: -1 }), mark('s1', 122, 26.5), mark('s2', 124.8, 26.5), human('trimmer', 'hand', 106.6, 27, { job: 'carry', patrol: ['tr1', 'tr2'], carries: 'barrel', face: 1 }), mark('tr1', 105, 26.5), mark('tr2', 111.6, 26.5), human('boilerGuard', 'guard', 134, 15, { job: 'patrol', patrol: ['b1', 'b2'] }), mark('b1', 133, 14.5), mark('b2', 139, 14.5), human('boilerGuard2', 'guard', 122.4, 15, { job: 'guard', face: -1, pal: 'stoker' }), device('alarm', 'boilerAlarm', 107.6, 24.8, 'ALARM', []),
    device('valve', 'valveB', 139.2, 25, 'fuel valve, starboard', [['flag', 'vB']], { once: true }), mark('mValveB', 138, 26), prop('fuel', 121.6, 15), prop('fuel', 124.8, 15), prop('crate', 107.8, 27), prop('barrel', 105, 15), prop('toolbox', 135, 27), door('oilHatch', 'plank', 121, 28, 123, 29),
    deco('boiler', 117, 23, 7, 7), deco('boiler', 130, 23, 7, 7), deco('duct', 130, 13, 5, 3), deco('gauges', 110.6, 20, 2, 2), deco('gauges', 123.6, 18, 2, 2), deco('sign', 137.4, 21, 3, 1, { text: 'FUEL S' }), deco('pipes', 122.5, 12, 6, 1), deco('sacks', 105.6, 27, 2, 1), deco('valves', 136, 23, 2, 2),
    // ---- oil store ----
    door('oilDoor', 'plank', 101, 33, 102, 36), lamp('oilLamp', 'cage', 113, 30.4, { r: 5.5 }), prop('fuel', 107, 36), prop('fuel', 108.2, 36), prop('fuel', 112, 36), prop('barrel', 114, 36), prop('barrel', 116, 36), { type: 'egg', id: 'oilEgg', x: 124.6, y: 33.2 }, deco('barrels', 110, 36, 4, 2), deco('barrels', 116.4, 36, 3, 2), deco('sign', 107.6, 33.4, 4, 1, { text: 'NO FLAME' }), deco('tank', 122, 34, 3, 3),
    // ---- shaft tunnel ----
    door('tunnelDoor', 'bulk', 101, 41, 102, 46), zone('zTunnel', 104, 40, 141, 47), lamp('tunnelA', 'red', 109, 40.4, { r: 6 }), lamp('tunnelB', 'red', 131, 40.4, { r: 6 }), door('tunnelBoards', 'plank', 119, 40, 120, 46), human('tunnelGuard', 'guard', 128.6, 46, { job: 'patrol', patrol: ['t1', 't2'], face: -1 }), mark('t1', 123, 45.5), mark('t2', 132.6, 45.5), human('tunnelGuard2', 'guard', 132.8, 46, { job: 'guard', face: -1, pal: 'tunnelGuard' }), { type: 'nest', id: 'nest6', x: 113.5, y: 44 }, prop('barrel', 126, 46), prop('crate', 106.4, 46), mark('mTunnel', 106, 44), mark('mOut', 137.5, 53), { type: 'exit', id: 'down', to: 'hold', x: 137.5, y: 55, w: 7, h: 1.6 },
    deco('shaft', 118, 46, 28, 2), deco('pipes', 119, 42.6, 10, 1), deco('stripes', 134, 46, 2, 1), deco('sign', 131, 43.4, 3, 1, { text: 'HOLD' }), deco('cables', 129, 43, 6, 1),
  ],
  // Three with helmet lamps come looking for whoever stopped her.
  spawns: {
    late: { type: 'human', kind: 'guard', id: 'late', at: 'mLate', job: 'patrol', patrol: ['r1', 'r2'], face: -1 },
    late4: { type: 'human', kind: 'guard', id: 'late4', at: 'mLate4', job: 'patrol', patrol: ['r2', 'r1'], face: -1 },
    late2: { type: 'human', kind: 'guard', id: 'late2', at: 'mLate2', job: 'patrol', patrol: ['lw3', 'lw1', 'lw2', 'lw1'], face: 1 },
    late3: { type: 'human', kind: 'guard', id: 'late3', at: 'mLate3', job: 'patrol', patrol: ['le1', 'le2'], face: -1 },
  },
  start: [['scene', 'title.engine'], ['music', 'engine'], ['engine', true], ['objective', 'obj.engine.surge'], ['goal', 'mBoards'], ['wait', 1.5], ['say', 'engine.arrive']],
  rules: [
    { when: 'zone:zStore', do: [['give', 'surge'], ['wait', 1], ['say', 'engine.surge'], ['wait', 5], ['say', 'engine.planks']] },
    { when: 'open:boards', do: [['say', 'engine.burner'], ['objective', 'obj.engine.valves'], ['goal', 'mFloor'], ['wait', 6], ['intercom', 'pa.engine.1']] },
    { when: ['zone:zWork', 'open:boards'], do: [['wait', 3], ['say', 'engine.fuel']] },
    { when: 'zone:zSteam', do: [['say', 'engine.steam'], ['goal', 'mValveA'], ['wait', 5], ['say', 'engine.heat']] },
    { when: 'zone:zHeavy', do: [['say', 'engine.heavy']] },
    { when: ['zone:zHeavy', 'mass<=5'], do: [['wait', 4], ['say', 'engine.small']] },
    { when: 'zone:zLedge', do: [['say', 'engine.valves']] },
    { when: 'flag:vA', do: [['shake', 0.2], ['intercom', 'pa.engine.2'], ['goal', 'mValveB']] },
    { when: ['flag:vA', 'flag:vB'], do: [['on', 'stopLever'], ['objective', 'obj.engine.stop'], ['goal', 'mStop']] },
    { when: ['flag:vB', '!flag:vA'], do: [['intercom', 'pa.engine.2'], ['goal', 'mValveA']] },
    { when: 'zone:zHall', do: [['wait', 1], ['say', 'engine.heart']] },
    { when: 'zone:zBoiler', do: [['wait', 4], ['intercom', 'pa.engine.3']] },
    { when: 'zone:zCabin', do: [['say', 'engine.chief']] },
    // The heart stops. Three seconds of nothing, then the ship begins to notice.
    { when: 'flag:stopped', do: [['engine', false], ['music', 'silence'], ['off', 'pistons'], ['off', 'fires'], ['off', 'jetA'], ['off', 'jetB'], ['off', 'jetC'], ['off', 'jetD'], ['camera', 'mHeart', 0.55, 6], ['shake', 0.5], ...oneByOne(['hallG', 'hallH', 'hallI', 'hallJ', 'hallC', 'hallD', 'hallA', 'hallB'], 0.35), ['die', 'main'], ['off', 'main'], ['wait', 0.4], ['say', 'engine.stop'], ['wait', 3], ['on', 'emergency'], ['spawn', 'late'], ['spawn', 'late2'], ['spawn', 'late3'], ['spawn', 'late4'], ['intercom', 'pa.engine.4'], ['objective', 'obj.engine.out'], ['goal', 'mCrankA'], ['on', 'crankA'], ['on', 'crankB'], ['checkpoint'], ['wait', 2], ['shake', 0.8], ['water', 'hallSea', 41.5, 0.12], ['say', 'engine.dark'], ['music', 'dread']] },
    { when: ['flag:cA', '!flag:cB'], do: [['goal', 'mCrankB']] },
    { when: ['flag:cA', 'flag:cB'], do: [['shake', 0.6], ['open', 'tunnelDoor'], ['water', 'tunnelSea', 42.5, 0.16], ['goal', 'mTunnel'], ['checkpoint']] },
    { when: 'zone:zTunnel', do: [['goal', 'mOut'], ['intercom', 'pa.engine.5'], ['wait', 3], ['say', 'engine.leave']] },
  ],
};
