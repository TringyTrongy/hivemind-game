import { cast } from './cast.js';
import { drawMap, mark, zone, door, human, prop, lamp, deco, device } from './draw.js';

// Deck 6, The Bridge. A tower, climbed from the deck line to the wheel.
//
//   y  7-17  wheelhouse: the captain and the helm, wings on both sides, the lift trunk down to the moon pool
//   y 18-25  the captain's passage: a breath, Hanneke, the red door
//   y 28-46  winch house: Carys in the Suit, two levels, a chain hoist, vents behind the walls
//   y 48-59  the barricade: the last guards who still take orders. Three ways in: front, ceiling, outside
//   y 61-71  radio room: Winifred. A shutter with two keys, or a window and the storm
//   y 73-84  chart room (right to left)
//   y 86-99  officers' cabins (left to right)
const W = 72, H = 102;
const d = drawMap(W, H, '~');

// The hull of the tower. The boat deck (y 45-48) is as wide as the ship, so nobody climbs past it outside.
d.box(0, 84, 72, 102, '#').box(8, 71, 64, 84, '#').box(10, 47, 62, 71, '#').box(0, 45, 72, 48, '#');
d.box(12, 25, 60, 46, '#').box(17, 17, 63, 26, '#').box(8, 5, 64, 18, '#').box(35, 1, 36, 5, '#');

// Cabins, with the linen passage over them and the stairwell at the end.
d.box(3, 90, 16, 99).box(17, 92, 30, 99).box(31, 92, 44, 99).box(45, 92, 50, 99);
d.box(16, 96, 17, 99).box(30, 96, 31, 99).box(44, 96, 45, 99);
// Every room behind a door that only people open has a vent as well, so that a body can always get out again.
d.box(4, 86, 50, 89).box(8, 89, 11, 90).box(18, 89, 20, 92, ',').box(33, 89, 35, 92, ',').box(46, 89, 48, 92, ',').walk(18, 20, 89).walk(33, 35, 89).walk(46, 48, 89).box(50, 74, 58, 99).box(58, 96, 59, 99).box(59, 93, 68, 99);
d.walk(50, 58, 84).ladder(54, 84, 99).walk(50, 54, 91).walk(55, 58, 79);

// Chart room: a duct in the ceiling, a gallery, the flag locker with the next ladder.
d.box(22, 77, 49, 84).box(49, 81, 50, 84).box(10, 73, 21, 84).box(21, 81, 22, 84);
d.box(21, 74, 50, 76, ',').box(35, 76, 37, 77, ',').box(22, 77, 25, 79, '#').walk(31, 42, 80).ladder(42, 80, 84);
d.box(12, 72, 17, 73).walk(12, 17, 71).ladder(14, 71, 84);

// Radio room, the landing before it, the stair after it, and the walkways outside.
d.box(11, 61, 20, 71).box(20, 68, 21, 71).box(20, 62, 21, 65, ',').box(21, 61, 46, 71).box(41, 61, 46, 63, '#').box(46, 67, 47, 71).box(47, 61, 61, 71);
d.walk(22, 31, 65).ladder(31, 65, 71).box(10, 66, 11, 69).box(54, 60, 59, 61).walk(54, 59, 59).ladder(56, 59, 71);
d.walk(2, 10, 71).walk(1, 10, 59).ladder(5, 59, 71);

// The barricade floor.
d.box(11, 51, 61, 59).box(11, 51, 14, 53, '#').box(57, 51, 61, 53, '#').box(44, 51, 45, 55, '#').box(10, 54, 11, 58).box(22, 48, 53, 50, ',').box(22, 50, 24, 51, ',').box(51, 50, 53, 51, ',');
d.walk(26, 34, 55).ladder(34, 55, 59).box(14, 47, 19, 51);

// The winch house. Ducts run up both sides and across the top. The Suit is too tall for the way in and cannot step over the sill
// of the vent, so both are safe places to pull at its hose from.
d.box(13, 39, 22, 46).box(22, 41, 23, 46).box(23, 42, 25, 46).box(25, 44, 26, 46).box(26, 31, 55, 46).box(26, 31, 28, 32, '#').box(53, 31, 55, 32, '#');
d.box(17, 38, 19, 39, ',').box(17, 36, 25, 38, ',').box(23, 28, 25, 38, ',').box(23, 28, 58, 30, ',').box(56, 28, 58, 44, ',').box(25, 32, 26, 35, ',').box(55, 32, 56, 35, ',').box(55, 41, 56, 44, ',');
d.walk(26, 35, 37).walk(45, 55, 37).ladder(29, 37, 46).ladder(51, 37, 46).box(38, 30, 42, 31, ',');
d.walk(14, 19, 46).ladder(16, 46, 59);
d.box(47, 26, 51, 31).walk(47, 51, 25).ladder(49, 25, 37);

// The captain's passage, its red door, the grate over it.
d.box(20, 19, 54, 25).box(33, 19, 34, 22, '#').box(33, 19, 34, 21, ',').box(22, 18, 27, 19).walk(22, 27, 17).ladder(24, 17, 25);
// The wheelhouse with the helm on its step, the wings, the lift trunk.
d.box(9, 7, 63, 17).box(9, 7, 12, 10, '#').box(12, 7, 16, 8, '#').box(60, 7, 63, 10, '#').box(56, 7, 60, 8, '#').box(43, 16, 55, 17, '#').box(8, 11, 9, 15).box(63, 11, 64, 15).walk(1, 8, 16).walk(64, 71, 16).box(56, 17, 60, 25);

export default {
  id: 'bridge', deck: 6, name: 'The Bridge', theme: 'bridge',
  floorMass: 7, startMass: 7, maxMass: 10, drill: 0.65, unlock: ['reach', 'hum', 'thread', 'surge', 'dim', 'chorus'],
  ambient: [0.012, 0.018, 0.03], look: { haze: 1, rain: 1, sway: 0.7, horizon: 82, wet: 0.5 },
  map: d.rows(), legend: {},
  entities: [
    { type: 'spawn', x: 5.5, y: 97 }, { type: 'exit', id: 'out', to: 'moonpool', x: 58, y: 24, w: 4, h: 2 },
    { type: 'nest', id: 'n1', x: 11.5, y: 97.6, r: 8 }, { type: 'nest', id: 'n2', x: 56.5, y: 82.6, r: 8 }, { type: 'nest', id: 'n3', x: 12.5, y: 69.6, r: 8 }, { type: 'nest', id: 'n4', x: 58.5, y: 69.6, r: 7 },
    { type: 'nest', id: 'n5', x: 2, y: 57.8, r: 9 }, { type: 'nest', id: 'n6', x: 19.5, y: 44.6, r: 6 }, { type: 'nest', id: 'n7', x: 44, y: 23.6, r: 8 },
    // Where the hum leads, where cameras look, where people walk
    mark('g.stair', 54, 88), mark('g.locker', 14, 82), mark('g.radio', 25, 69), mark('g.stair2', 56, 60), mark('g.boat', 16, 49), mark('g.arena', 40, 43), mark('g.trunk', 49, 34), mark('g.red', 34, 23), mark('mLast1', 48.4, 24.9), mark('mLast2', 51, 24.9), mark('g.wheel', 48, 15), mark('g.out', 58, 22),
    mark('v.tower', 36, 12), mark('v.sea', 66, 13), mark('v.hoist', 40, 38), mark('v.keys', 34, 67),
    mark('cab1', 13, 98), mark('lin1', 18, 88), mark('lin2', 45, 88), mark('cl1', 32.5, 79), mark('cl2', 39.5, 79), mark('run1', 24, 64), mark('run2', 41, 70), mark('cab2', 27, 98), mark('c1', 24, 83), mark('c2', 46, 83), mark('r1', 33, 70), mark('r2', 44, 70), mark('b1', 13, 58), mark('b2', 42, 58), mark('b3', 40, 58), mark('low1', 49, 70), mark('low2', 52, 70), mark('low3', 53, 70), mark('w1', 1, 58), mark('w2', 8, 58), mark('up1', 28, 36), mark('up2', 34, 36), mark('fly1', 47, 36), mark('fly2', 53, 36), mark('su1', 33, 45), mark('su2', 49, 45),
    zone('z.linen', 5, 86, 48, 89), zone('z.stair', 50, 74, 58, 90), zone('z.locker', 10, 73, 21, 84), zone('z.landing', 11, 61, 20, 71), zone('z.listen', 14, 61, 21, 71), zone('z.radio', 21, 61, 46, 71), zone('keyA', 22, 62, 25, 65), zone('keyB', 42, 67, 46, 71),
    zone('z.outside', 0, 48, 10, 71), zone('z.after', 47, 59, 61, 71), zone('z.front', 45, 51, 61, 59), zone('z.back', 11, 51, 26, 59), zone('z.ante', 13, 39, 22, 46), zone('z.arena', 26, 31, 55, 46), 
    zone('z.passage', 40, 19, 54, 25), zone('z.hanneke', 34, 19, 40, 25), zone('z.red', 20, 19, 33, 25), zone('z.bridge', 9, 7, 30, 17), zone('z.near', 29, 7, 46, 17), zone('z.trunk', 56, 17, 60, 25),

    // Doors
    door('h1', 'heavy', 8, 89, 11, 90), door('s1', 'slide', 16, 96, 17, 99), door('s2', 'slide', 30, 96, 31, 99), door('navy1', 'clear', 44, 96, 45, 99, { color: 'navy' }), door('g1', 'grate', 49, 86, 50, 89), door('gc1', 'grate', 18, 91, 20, 92), door('gc2', 'grate', 33, 91, 35, 92), door('gc3', 'grate', 46, 91, 48, 92), door('store', 'heavy', 58, 96, 59, 99),
    door('s3', 'slide', 49, 81, 50, 84), door('g2', 'grate', 49, 74, 50, 76), door('g3', 'grate', 35, 76, 37, 77), door('g4', 'grate', 21, 74, 22, 76), door('or1', 'clear', 21, 81, 22, 84, { color: 'orange' }),
    door('s4', 'slide', 20, 68, 21, 71), door('g12', 'grate', 20, 62, 21, 65), door('win1', 'glass', 10, 66, 11, 69), door('shutter', 'bulk', 46, 67, 47, 71), door('win2', 'glass', 10, 54, 11, 58),
    door('planks', 'plank', 44, 55, 45, 59), door('g5', 'grate', 22, 50, 24, 51), door('g6', 'grate', 51, 50, 53, 51), door('h2', 'heavy', 14, 47, 19, 48),
    door('cage', 'grate', 22, 41, 23, 46), door('g7', 'grate', 25, 32, 26, 35), door('g11', 'grate', 17, 38, 19, 39), door('g8', 'grate', 55, 32, 56, 35), door('g9', 'grate', 55, 41, 56, 44), door('clamp', 'grate', 38, 30, 42, 31), door('trunk', 'bulk', 47, 26, 51, 28),
    door('red', 'clear', 33, 22, 34, 25, { color: 'red' }), door('g10', 'grate', 33, 19, 34, 21), door('win3', 'glass', 8, 11, 9, 15), door('win4', 'glass', 63, 11, 64, 15), door('lift', 'bulk', 56, 17, 60, 18),

    // Cabins: one steward awake, one officer asleep
    human('steward', 'hand', 24.5, 99, { job: 'work', patrol: ['cab1', 'cab2'], face: -1 }), human('mate3', 'officer', 39, 99, { job: 'sleep' }), human('laundry', 'hand', 41, 89, { job: 'carry', carries: 'bag', patrol: ['lin1', 'lin2'], face: 1 }),
    // Chart room
    human('plotter', 'officer', 34, 84, { job: 'work', face: 1 }), human('chartg', 'guard', 45, 84, { job: 'patrol', patrol: ['c1', 'c2'] }), human('chartg2', 'guard', 27, 84, { job: 'guard', face: 1, pal: 'plotter' }), device('alarm', 'chartAlarm', 47.4, 81.8, 'ALARM', []), human('clerk', 'tech', 38, 80, { job: 'work', patrol: ['cl1', 'cl2'], face: -1 }),
    // Radio room
    cast('win', 37.5, 71, { job: 'sit', face: 1 }), human('runner', 'hand', 27, 65, { job: 'work', patrol: ['run1', 'run2'], face: 1 }), human('radiog2', 'guard', 43, 71, { job: 'guard', face: -1, pal: 'win' }), human('radiog', 'guard', 34, 71, { job: 'patrol', patrol: ['r1', 'r2'], face: 1 }), human('lookout', 'guard', 6.5, 59, { job: 'patrol', patrol: ['w2', 'w1'] }), human('lookout2', 'guard', 8.6, 71, { job: 'guard', face: -1, pal: 'lookout' }),
    // The barricade
    cast('cosmin', 31, 59, { job: 'guard', face: 1 }), human('bar1', 'guard', 38, 59, { job: 'guard', face: 1 }), human('bar2', 'guard', 41, 59, { job: 'guard', face: 1 }), human('bar3', 'guard', 30, 55, { job: 'guard', face: 1 }), human('barback', 'guard', 18.4, 59, { job: 'patrol', patrol: ['bk1', 'bk2'], face: -1 }), mark('bk1', 15, 58), mark('bk2', 22, 58), human('barb', 'burner', 25, 59, { job: 'idle', face: 1 }),
    // The winch house
    cast('carys', 46, 46, { job: 'patrol', patrol: ['su1', 'su2'], face: -1 }), human('winchman', 'tech', 30.6, 37, { job: 'work', face: 1 }), human('winchg', 'guard', 31, 46, { job: 'guard', face: -1 }), human('flyg', 'guard', 50, 37, { job: 'patrol', patrol: ['fly1', 'fly2'] }), human('floorg', 'guard', 53.6, 46, { job: 'guard', face: -1, pal: 'winchg' }),
    // The captain's passage and the wheelhouse
    cast('hanneke', 37, 25, { job: 'idle', face: 1, calm: true }),
    cast('nazim', 52, 16, { job: 'work', face: 1, calm: true }), cast('captain', 46.5, 16, { weapon: null, job: 'idle', face: 1, calm: true }),

    // Light: warm pools with dark between them, harsher the higher you get, then almost nothing at the top
    lamp('l1', 'cage', 14.5, 90.6, { r: 6 }), lamp('l2', 'bulb', 23.5, 92.6, { r: 7 }), lamp('l3', 'sconce', 33, 95, { r: 5 }), lamp('l4', 'bulb', 47.5, 92.5, { r: 6 }), lamp('l5', 'cage', 24, 86.5, { r: 5 }), lamp('l6', 'red', 51, 86, { r: 5 }), lamp('l6b', 'bulb', 66, 93.6, { r: 5 }),
    lamp('l7', 'bulb', 28, 77.6, { r: 7 }), lamp('l8', 'bulb', 44, 77.6, { r: 7 }), lamp('l9', 'sconce', 37, 82, { r: 4 }), lamp('l10', 'cage', 19, 73.6, { r: 6 }), lamp('l11', 'screen', 24, 81, {}), lamp('l11b', 'cage', 56, 74.6, { r: 6 }),
    lamp('l12', 'bulb', 16, 61.6, { r: 6 }), lamp('l13', 'bulb', 26, 61.6, { r: 6 }), lamp('l14', 'screen', 39.5, 69, { r: 5 }), lamp('l15', 'screen', 36, 68, { r: 4 }), lamp('l16', 'sconce', 44, 64, { r: 6 }), lamp('kA', 'red', 23, 62.6, { r: 3, on: false }), lamp('kB', 'red', 45.4, 67.2, { r: 3, on: false }), lamp('l17', 'cage', 52, 61.6, { r: 7 }),
    lamp('search', 'arc', 9.6, 49, { aim: 2.1, sweep: 0.6, period: 9, cone: 0.17, r: 24, circuit: 'search' }),
    lamp('arc4', 'arc', 36, 51.5, { aim: 0.34, cone: 0.2, r: 26, circuit: 'arc4' }), lamp('l18', 'red', 30, 51.6, { r: 6 }), lamp('l19', 'cage', 20, 51.5, { r: 6 }), lamp('l20', 'bulb', 54, 51.6, { r: 5 }),
    lamp('l21', 'sconce', 14, 42, { r: 5 }), lamp('l22', 'flood', 28.6, 31.6, { aim: 0.95, r: 20 }), lamp('l23', 'cage', 33, 38.6, { r: 6 }), lamp('l24', 'cage', 47, 38.6, { r: 6 }), lamp('l25', 'red', 51.5, 31.6, { r: 6 }),
    lamp('l26', 'sconce', 50, 21, { r: 5 }), lamp('l27', 'sconce', 37, 21.5, { r: 5 }), lamp('l28', 'candle', 28, 23.6, { r: 4 }),
    lamp('i1', 'screen', 30, 13.4, { r: 4, circuit: 'instruments' }), lamp('i2', 'screen', 37, 13.4, { r: 4, circuit: 'instruments' }), lamp('i3', 'screen', 44, 13.4, { r: 5, circuit: 'instruments' }), lamp('i4', 'sconce', 49, 13, { r: 5, circuit: 'instruments' }), lamp('i5', 'screen', 53.5, 13.4, { r: 5, circuit: 'instruments' }), lamp('i6', 'red', 58, 8.6, { r: 5, circuit: 'instruments' }), lamp('i7', 'sconce', 17, 12, { r: 4 }), lamp('mast', 'red', 34.4, 2, { r: 8 }), lamp('deckl', 'cage', 2, 83.4, { r: 6 }),

    // Hands-on things
    device('radio', 'mic', 39.5, 69.4, 'SHIP\'S ADDRESS', [['flag', 'mic'], ['say', 'bridge.mouth'], ['intercom', 'pa.bridge.3'], ['goto', 'bar1', 'low1'], ['goto', 'bar2', 'low2'], ['goto', 'barb', 'low3'], ['open', 'shutter'], ['goal', 'g.stair2']], { once: true }),
    device('breaker', 'brk4', 59.4, 56, 'FLOODLIGHT', [['off', 'arc4']], { undo: [['on', 'arc4']] }), device('panel', 'hatchp', 20.5, 57, 'BOAT DECK HATCH', [['open', 'h2']]),
    device('panel', 'planksp', 42.4, 57, 'BARRICADE', [['break', 'planks']]),
    device('lever', 'hoist', 32.5, 35.4, 'CHAIN HOIST', [['break', 'clamp'], ['camera', 'v.hoist', 0.9, 1.2]], { once: true }), device('panel', 'trunkp', 54, 35.5, 'TRUNK HATCH', [['open', 'trunk'], ['goal', 'g.trunk']]),
    device('panel', 'knock', 34.6, 23.4, 'CALL THE BRIDGE', [['wait', 1.4], ['open', 'red']]),
    device('panel', 'wheel', 50, 14.6, 'THE WHEEL', [['flag', 'turned']], { once: true }), device('lever', 'wheel2', 50, 13.6, 'THE WHEEL', [['flag', 'turned']], { once: true, enabled: false }),

    // Things to throw
    prop('bag', 7, 99), prop('crate', 13.5, 99), prop('chair', 27, 99), prop('bottle', 20, 99), prop('toolbox', 47, 99), prop('bag', 20, 89), prop('bag', 23, 89), prop('bucket', 33, 89), prop('crate', 62, 99), prop('fuel', 64, 99),
    prop('chair', 30, 84), prop('monitor', 40, 80), prop('crate', 24, 84), prop('extinguisher', 48, 84), prop('crate', 18, 84), prop('chair', 36, 71), prop('monitor', 24, 65), prop('toolbox', 42, 71), prop('crate', 18, 71), prop('crate', 49, 71), prop('barrel', 53, 71),
    prop('crate', 43, 59), prop('crate', 42, 59), prop('crate', 42.5, 58), prop('fuel', 36, 59), prop('gascan', 24, 59), prop('crate', 47, 59), prop('crate', 48, 59), prop('barrel', 58, 59), prop('chair', 28, 55), prop('bucket', 7, 59),
    prop('anchor', 40, 30, { heavy: true }), prop('fuel', 27.5, 46), prop('fuel', 53.5, 46), prop('fuel', 47, 37), prop('gascan', 34, 37), prop('crate', 36, 46), prop('crate', 45, 46), prop('barrel', 48, 46), prop('toolbox', 31, 37), prop('crate', 14, 46),
    prop('chair', 47, 25), prop('bottle', 30, 25), prop('chair', 21, 25), prop('chair', 38, 17), prop('bucket', 12, 17),

    // Keepsakes
    { type: 'memory', id: 'mem1', key: 'mem.ring', x: 65, y: 97.6 }, { type: 'memory', id: 'mem2', key: 'mem.apology', x: 48.5, y: 63 }, { type: 'memory', id: 'mem3', key: 'mem.coat', x: 22, y: 23.6 },

    // Dressing
    deco('hose', 4, 96), deco('boots', 13, 99), deco('sign', 14, 94, 1, 1, { text: 'OFFICERS' }), deco('table', 24, 99, 3, 1), deco('clock', 27, 94), deco('bunk', 41, 99, 2, 2), deco('desk', 34, 99, 2, 1), deco('photos', 36, 95, 2, 1), deco('porthole', 39, 94.5), deco('towel', 47, 95), deco('washer', 12, 89), deco('washer', 14, 89), deco('laundry', 28, 87, 5, 1), deco('laundry', 37, 87, 4, 1), deco('shelf', 44, 89, 2, 2), deco('vpipes', 57, 90, 1, 6), deco('number', 52, 88, 2, 2, { text: '6' }), deco('locker', 61, 99, 3, 2),
    deco('chart', 33, 84, 3, 1), deco('map', 27, 80, 4, 2), deco('map', 45, 80.5, 3, 2), deco('bookshelf', 39.5, 80, 3, 2), deco('desk', 25, 84, 2, 1), deco('binnacle', 19.5, 84), deco('flag', 12, 78), deco('flag', 18, 79), deco('rack', 11, 84, 1, 3),
    deco('radio', 40, 71), deco('desk', 39, 71, 4, 1), deco('rack', 43.5, 71, 2, 3), deco('rack', 33.5, 71, 2, 3), deco('sign', 34, 65, 5, 1, { text: 'TWO KEYS TWO MEN' }), deco('console', 23.5, 65), deco('console', 44.6, 71), deco('cables', 38, 63, 8, 1), deco('clock', 36, 66.6), deco('window', 15, 65, 2, 2), deco('lifering', 9, 69), deco('cowl', 2, 71), deco('rail', 4, 59, 7, 1),
    deco('sacks', 39.5, 59, 2, 1), deco('crib', 22, 59), deco('sign', 48, 54, 3, 1, { text: 'HOLD HERE' }), deco('stripes', 45.6, 59, 1, 1), deco('bench', 14, 59, 2, 1), deco('axe', 20.5, 54), deco('lifeboat', 6, 45, 8, 3), deco('davit', 2, 45), deco('lifeboat', 65, 45, 8, 3), deco('davit', 70, 45),
    deco('suitrack', 18, 46, 2, 2), deco('bench', 14.5, 46, 2, 1), deco('chain', 39, 30, 1, 2), deco('chain', 41, 30, 1, 2), deco('chain', 36, 37, 1, 6), deco('chain', 44, 34, 1, 3), deco('winch', 32, 37, 2, 1), deco('capstan', 45.6, 46), deco('cables', 50, 33, 6, 1), deco('stripes', 40, 46, 6, 1), deco('number', 31, 43, 2, 2, { text: '4T' }), deco('bell', 53, 46, 2, 3),
    deco('photos', 47, 22, 3, 1), deco('plant', 41, 25), deco('bookshelf', 51.5, 25, 2, 3), deco('porthole', 44, 21.5), deco('sign', 35, 20.8, 2, 1, { text: 'MASTER' }), deco('bunk', 27, 25, 3, 1), deco('desk', 30.5, 25, 2, 1), deco('photo', 26.6, 22), deco('mirror', 21.5, 22),
    deco('wheel', 50, 16), deco('telegraph', 48.2, 16), deco('binnacle', 53.6, 16), deco('console', 30, 17, 3, 1), deco('console', 37, 17, 3, 1), deco('console', 44.4, 16, 2, 1), deco('periscope', 33, 11, 1, 4), deco('window', 20, 11, 8, 3), deco('window', 33, 11, 8, 3), deco('window', 46, 11, 8, 3), deco('window', 57, 11, 6, 3), deco('chart', 20, 17, 3, 1), deco('shipbell', 41, 8), deco('rail', 4, 16, 7, 1), deco('rail', 68, 16, 7, 1), deco('clock', 28, 9),
  ],
  spawns: {
    last1: { type: 'human', kind: 'guard', id: 'last1', at: 'mLast1', job: 'guard', face: -1 },
    last2: { type: 'human', kind: 'guard', id: 'last2', at: 'mLast2', job: 'guard', face: 1 },
  },
  start: [['scene', 'title.bridge'], ['engine', false], ['say', 'bridge.arrive'], ['objective', 'obj.bridge.radio'], ['music', 'bridge'], ['goal', 'g.stair'], ['wait', 7], ['intercom', 'pa.bridge.1'], ['flag', 'storm']],
  rules: [
    { when: 'flag:storm', once: false, do: [['flag', 'storm', false], ['wait', 13], ['thunder'], ['flag', 'storm']] },
    { when: 'zone:z.stair', do: [['goal', 'g.locker']] },
    { when: 'zone:z.locker', do: [['goal', 'g.radio'], ['intercom', 'pa.bridge.2']] },
    { when: 'zone:z.landing', do: [['say', 'bridge.voice']] },
    // Two people on two keys open the shutter. The lamps answer each of them.
    { when: 'zonehost:keyA', once: false, do: [['on', 'kA']] }, { when: '!zonehost:keyA', once: false, do: [['off', 'kA']] },
    { when: 'zonehost:keyB', once: false, do: [['on', 'kB']] }, { when: '!zonehost:keyB', once: false, do: [['off', 'kB']] },
    { when: ['zonehost:keyA', 'zonehost:keyB'], do: [['open', 'shutter'], ['goal', 'g.stair2']] },
    { when: 'open:shutter', do: [['objective', 'obj.bridge.suit']] },
    { when: 'zone:z.outside', do: [['goal', 'g.boat'], ['music', 'storm']] },
    { when: 'zone:z.after', do: [['goal', 'g.boat']] },
    { when: 'zone:z.back', do: [['goal', 'g.boat'], ['objective', 'obj.bridge.suit']] },
    { when: 'zone:z.ante', do: [['goal', 'g.arena']] }, { when: ['zone:z.ante', '!open:trunk'], once: false, do: [['checkpoint']] },
    { when: ['zone:z.ante', 'flag:mic'], do: [['intercom', 'pa.bridge.4']] }, // these two are read in the voice you took
    { when: 'zone:z.arena', do: [['say', 'bridge.suit'], ['music', 'boss'], ['wait', 10], ['flag', 'hint.hose']] },
    { when: ['flag:hint.hose', '!open:trunk'], do: [['say', 'bridge.hose']] },
    { when: 'dead:carys', do: [['flag', 'suitdown']] }, { when: 'held:carys', do: [['flag', 'suitdown']] },
    // The captain's own two come down the trunk to see who is still standing. Their lamps show in the shaft before they do.
    { when: 'flag:suitdown', do: [['say', 'bridge.carys'], ['checkpoint'], ['wait', 1.5], ['open', 'trunk'], ['goal', 'g.trunk'], ['objective', 'obj.bridge.door'], ['spawn', 'last1'], ['wait', 1.2], ['spawn', 'last2'], ['goto', 'last1', 'fly1'], ['goto', 'last2', 'fly2']] },
    { when: ['dead:last1', 'dead:last2'], do: [['music', 'bridge']] },
    { when: 'zone:z.passage', do: [['objective', 'obj.bridge.door'], ['goal', 'g.red'], ['music', 'quiet']] },
    { when: 'zone:z.hanneke', do: [['say', 'bridge.hanneke'], ['wait', 7], ['flag', 'hint.door']] },
    { when: ['flag:hint.door', '!open:red', 'zone:z.hanneke'], do: [['say', 'bridge.door']] },
    { when: 'zone:z.red', do: [['goal', 'g.wheel']] },
    { when: 'zone:z.bridge', do: [['say', 'bridge.captain'], ['objective', 'obj.bridge.helm'], ['goal', 'g.wheel']] },
    { when: ['zone:z.near', '!dead:captain'], do: [['scene', 'captain']] },
    { when: 'held:captain', do: [['say', 'bridge.helm']] },
    { when: 'held:nazim', do: [['say', 'bridge.helm']] },
    // With both of them gone there are still hands. Ours.
    { when: ['dead:captain', 'dead:nazim'], do: [['on', 'wheel2'], ['say', 'bridge.helm']] },
    { when: 'flag:turned', do: [['off', 'wheel2'], ['shake', 0.5], ['camera', 'v.sea', 0.7, 6], ['wait', 2], ['shake', 1], ['off', 'instruments'], ['say', 'bridge.turned'], ['wait', 4.5], ['open', 'lift'], ['objective', 'obj.bridge.down'], ['goal', 'g.out']] },
    { when: ['open:lift', 'flag:mic'], do: [['wait', 1], ['intercom', 'pa.bridge.5']] },
    { when: ['flag:turned', 'zone:z.trunk'], do: [['say', 'bridge.leave']] },
  ],
};
