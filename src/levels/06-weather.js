import { crew } from '../story/crew.js';
import { drawMap, mark, zone, door, human, prop, lamp, deco, device } from './draw.js';

// Deck 5, the Weather Deck. Open sky: hold on to something or fall. The hull is broken amidships and the sea is in the gap.
//
//   lift shaft (12) -> cargo deck, double hatch (42-48), two consoles -> hold one -> THE WELL (56-84), open sea
//   -> hold two -> up behind the barricade (97) -> the crane (105-114), its load through the big door (126) -> lobby -> tower
//
// High road for the bold: the container wall (52), the derrick (56-69), a jump, the crane boom (77-120).
const W = 168, H = 46, DECK = 30, SEA = 38.4;
const d = drawMap(W, H, '~');

d.box(4, DECK, 56, H, '#').box(84, DECK, W, H, '#');
// Below, where you wake: the bottom of the cargo lift.
d.box(6, 37, 21, 45, '.').box(17, 42, 21, 45, '#').box(12, DECK, 16, 37);
// Cargo deck.
d.box(20, 24, 28, 30, '#').box(21, 27, 28, 30, '.').box(23, 21, 27, 24, '#').box(31, 27, 34, 30, '#');
d.box(36, 8, 38, 30, '%').walk(34, 41, 13);
d.box(51, 22, 56, 30, '#').box(53, 16, 56, 22, '#');
d.box(38, 32, 55, 44, '.').walk(42, 48, DECK).box(42, 31, 48, 32, '.').box(46, 39, 50, 44, '#').box(38, 41, 41, 44, '#').box(55, 34, 56, 37);
// The Well: one container left hanging on its chain, a derrick above. Two real jumps, or two pulls on a tendril.
d.walk(56, 69, 12);
// Hold two, a ladder to the deck, a hatch behind the guards.
d.box(86, 32, 120, 44, '.').box(110, 38, 113, 44, '#').box(113, 41, 116, 44, '#').box(84, 34, 86, 37, '.').walk(95, 103, 38).ladder(96, 38, 44).ladder(92, DECK, 44).walk(102, 106, DECK).box(102, 31, 106, 32, '.').box(86, 41, 89, 44, '#');
d.box(97, 29, 99, 30, '#');
// The crane: a lattice tower, a cab, a boom.
d.box(109, 11, 111, 30, '%').box(105, 15, 115, 21, '#').box(106, 16, 114, 20, '.').box(105, 17, 106, 19, '.').ladder(113, 20, DECK).walk(77, 121, 10);
// Superstructure (as high as the sky, so that nobody climbs over it): the big door, a lobby, and the outside of the bridge tower.
d.box(126, 0, 146, DECK, '#').box(126, 25, 128, 30, '.').box(128, 21, 143, 30, '.').box(143, 25, 146, 28, '.').box(133, 21, 137, 23, '#').box(144, 12, 146, 15, '~').box(144, 19, 146, 22, '~').box(145, 5, 146, 8, '~').walk(146, 151, 10);
d.box(161, 9, 163, DECK, '%').walk(159, 165, 9);

const who = (id) => { const c = crew(id); return { name: c.name, named: true, voice: 'taken.' + id, job: c.job || 'idle', ...(c.weapon === undefined ? {} : { weapon: c.weapon }) }; };
// Two consoles want two people. With fewer than two left on the cargo deck the sea does it instead.
const cargo = ['brid', 'deck1', 'deck2', 'lindiwe'];
const seaOpens = cargo.map((left) => ({ when: ['!open:hatch', '!flag:swing', ...cargo.filter((id) => id !== left).map((id) => 'dead:' + id)], do: [['wait', 5], ['thunder'], ['shake', 1], ['open', 'hatch'], ['goal', 'well']] }));
const foredeck = ['halvard', 'rig1', 'rig2', 'ibrahim', 'pavlo', 'line2', 'line3', 'joaquim'];
// A console stays lit for a moment, so that two of them can be pressed together or one right after the other.
const lit = (flag, sec = 1.6) => [['flag', flag, true], ['wait', sec], ['flag', flag, false]];

const text = (t, more) => ({ text: t, ...more });
const rust = [0.4, 0.15, 0.08], blue = [0.08, 0.17, 0.3], white = [0.55, 0.57, 0.55], yellow = [0.55, 0.38, 0.06];
const dress = [
  // Bottom of the lift.
  deco('sign', 10, 40, 3, 1, text('CARGO LIFT')), deco('cables', 14, 38, 8, 1), deco('barrels', 19, 42, 3, 2), deco('stripes', 14, 45, 5, 1), deco('mop', 7, 45), deco('chain', 13, 37, 1, 7), deco('lifering', 17, 40),
  // Cargo deck: people clipped to rails, being counted.
  deco('rail', 6, 30, 4, 1), deco('lifering', 5.6, 28.6), deco('bollard', 10.5, 30), deco('cowl', 18.2, 30, 1, 2), deco('container', 24, 30, 8, 3, text('PERPETUA', { color: rust, z: -1.4 })), deco('container', 16.6, 30, 5, 3, { color: blue, z: -2.2 }), deco('container', 30, 30, 5, 5, text('SALV 11', { color: yellow, z: -2.2 })),
  deco('shelf', 24, 30, 3, 2), deco('mast', 37, 30, 2, 22), deco('flag', 38.5, 10), deco('wires', 45, 14, 14, 4), deco('capstan', 40.2, 30), deco('stripes', 45, 30, 6, 1), deco('container', 47.4, 30, 6, 3, { color: white, z: -2.4 }), deco('container', 47, 27, 5, 3, { color: rust, z: -2.4 }), deco('tarp', 32, 27, 3, 2),
  // Hold one.
  deco('cargo', 39.5, 41, 3, 3), deco('net', 44, 38, 4, 5), deco('crates', 48, 39, 2, 2, text('CABLE')), deco('chain', 50.6, 38, 1, 6), deco('sign', 53.4, 36, 2, 1, text('SHELL DOOR')), deco('laundry', 42, 35, 5, 1), deco('hammock', 52, 41, 3, 2), deco('stain', 47, 36, 4, 3),
  // The Well.
  deco('scratches', 57, 34, 1, 3), deco('net', 57, 37, 2, 6), deco('net', 83, 37, 2, 6), deco('wires', 62, 14, 12, 3), deco('growth', 83, 38, 2, 2),
  // Hold two: a camp.
  deco('table', 97.5, 44, 2, 1), deco('radio', 97.5, 43), deco('cot', 88, 41, 2, 1), deco('candles', 90, 44), deco('photo', 89.4, 41.8), deco('cylinders', 107, 44, 2, 2), deco('rack', 101.5, 38, 2, 2), deco('sign', 107.4, 34, 3, 1, text('CREW THIS WAY')), deco('arrow', 104, 34), deco('cargo', 111.5, 38, 3, 2), deco('crates', 114.5, 41, 2, 2), deco('bookshelf', 117.5, 44, 3, 3), deco('growth', 119, 44, 2, 2),
  // Foredeck, barricade, crane.
  deco('rail', 88, 30, 6, 1), deco('stripes', 98, 29, 2, 1), deco('crane', 110, 30, 4, 20), deco('chain', 100, 21, 1, 11), deco('hook', 100, 21), deco('winch', 107, 30, 2, 2), deco('stripes', 117.5, 30, 3, 1), deco('sign', 124.6, 27, 2, 1, text('KEEP CLEAR')), deco('stripes', 125.6, 29.8, 1, 5), deco('lifeboat', 122.4, 30, 4, 2), deco('davit', 124.6, 30, 1, 4), deco('chair', 109, 20), deco('photo', 111, 17.8), deco('gauge', 112.6, 18),
  // Lobby and the outside of the tower.
  deco('rail', 130, 30, 3, 1), deco('map', 135, 26.6, 4, 3), deco('sign', 131, 25, 4, 1, text('MUSTER A')), deco('bench', 138.6, 30, 3, 1), deco('suitrack', 141.6, 30, 2, 3), deco('corkboard', 139, 26, 2, 1), deco('porthole', 141, 23.4), deco('vpipes', 146.6, 30, 1, 20), deco('rail', 149, 10, 4, 1), deco('mast', 162, 30, 2, 22), deco('funnel', 156, 30, 5, 9), deco('cowl', 152, 30, 1, 2), deco('lifeboat', 165.4, 30, 4, 2), deco('stripes', 148.5, 5, 5, 1),
];

export default {
  id: 'weather', deck: 5, name: 'The Weather Deck', theme: 'weather',
  floorMass: 6, startMass: 6, maxMass: 9, drill: 1.05, unlock: ['reach', 'hum', 'thread', 'surge', 'dim'],
  ambient: [0.014, 0.02, 0.034], look: { rain: 1, sway: 1, haze: 1.8, horizon: 37, wet: 1 },
  map: d.rows(), legend: {},
  waters: [{ id: 'sea', x0: 56, y0: 36, x1: 84, y1: H, level: SEA }, { id: 'sea0', x0: 0, y0: 36, x1: 4, y1: H, level: SEA }],
  entities: [
    ...dress,
    { type: 'spawn', x: 8.5, y: 43 }, { type: 'exit', id: 'out', to: 'bridge', x: 148.5, y: 3.5, w: 5, h: 1.4 },
    { type: 'nest', id: 'n1', x: 14, y: 41 }, { type: 'nest', id: 'n2', x: 43, y: 42.6 }, { type: 'nest', id: 'n3', x: 87.3, y: 39.6 }, { type: 'nest', id: 'n4', x: 141.6, y: 22.6 }, { type: 'nest', id: 'n5', x: 92, y: 9.2 },
    mark('up', 14, 29), mark('group', 44, 28), mark('hatchview', 45, 31), mark('well', 58, 35), mark('wellview', 70, 27), mark('holdtwo', 88, 35), mark('behind', 104, 31), mark('mCamp', 100.5, 36), mark('cab', 108, 18), mark('slam', 122.2, 27), mark('swinglow', 70.8, 34), mark('bigdoor', 124, 26), mark('tower', 148.5, 6),
    mark('net0', 2.6, 29), mark('net1', 57, 34.6), mark('net2', 83, 34.6), mark('w1', 39, 30), mark('w2', 50, 30), mark('g1', 88, 30), mark('g2', 95, 30), mark('g3', 107, 30), mark('g4', 119, 30),
    zone('z.deck', 8, 20, 22, 30), zone('z.rail', 1, 24, 12, 30), zone('z.chorus', 23, 12, 38, 30), zone('z.count', 34, 8, 51, 30), zone('z.hold1', 39, 33, 55, 44), zone('z.well', 56, 10, 62, 37), zone('z.sea0', 0, 39.4, 4, 46), zone('z.sea1', 56, 39.4, 70, 46), zone('z.sea2', 70, 39.4, 84, 46),
    zone('z.hold2', 86, 32, 120, 44), zone('z.line', 84, 24, 97, 30), zone('z.fore', 102, 18, 126, 32), zone('z.camp', 99, 32, 109, 38), zone('z.plate', 116, 27, 119, 30), zone('z.lobby', 128, 21, 143, 30), zone('z.climb', 146, 22, 168, 30), zone('z.tower', 146, 3, 152, 10),
    door('store', 'plank', 27, 27, 28, 30), door('hatch', 'bulk', 42, 31, 48, 32), door('shell', 'grate', 55, 34, 56, 37), door('weld', 'plank', 102, 31, 106, 32), door('cabwin', 'glass', 105, 17, 106, 19), door('big', 'bulk', 126, 25, 128, 30), door('vent', 'grate', 145, 25, 146, 28), door('storm', 'bulk', 143, 25, 144, 28),
    // Cargo deck: the count is wrong.
    human('lindiwe', 'hand', 8, 30, { ...who('lindiwe'), face: -1 }), human('brid', 'officer', 44, 30, { ...who('brid'), weapon: null, face: -1 }), human('deck1', 'hand', 37, 30, { job: 'work' }), human('deck2', 'tech', 49, 30, { job: 'carry', patrol: ['w2', 'w1'] }),
    // Hold two: people who have had enough, and one who is still welding.
    human('halvard', 'guard', 90, 44, { ...who('halvard'), job: 'sit' }), human('rig1', 'hand', 93.4, 44, { job: 'smoke', face: -1 }), human('rig2', 'tech', 99, 38, { job: 'work' }), human('ibrahim', 'burner', 105, 44, { ...who('ibrahim'), job: 'work' }),
    // The barricade.
    human('pavlo', 'guard', 100, 30, { ...who('pavlo'), weapon: 'pistol', job: 'guard', face: -1 }), human('line2', 'guard', 101.5, 30, { weapon: 'pistol', job: 'guard', face: -1 }), human('line3', 'guard', 118, 30, { job: 'patrol', patrol: ['g4', 'g3'] }),
    human('lob1', 'guard', 137.4, 30, { job: 'guard', face: -1 }), human('lob2', 'guard', 140, 30, { job: 'guard', face: -1, pal: 'lob1' }), human('lob3', 'officer', 133.6, 30, { job: 'patrol', patrol: ['lm1', 'lm2'], face: -1 }), human('lob4', 'hand', 142, 30, { job: 'idle', face: -1 }), mark('lm1', 130.4, 29.5), mark('lm2', 135.4, 29.5), human('wing2', 'guard', 150.4, 10, { job: 'guard', face: 1, pal: 'wing' }), human('hawk', 'guard', 54.5, 16, { job: 'guard' }), human('wing', 'guard', 148.5, 10, { job: 'guard' }), human('stow1', 'guard', 48, 39, { job: 'guard', face: -1 }), human('stow2', 'hand', 53, 44, { job: 'work' }),
    human('joaquim', 'hand', 109, 20, { ...who('joaquim'), face: -1 }),
    // Light: masts, work lamps, one arc that owns the deck in front of the barricade.
    lamp('l0', 'cage', 9, 37.5, { r: 6 }), lamp('l1', 'cage', 5.4, 28.8, { r: 5 }), lamp('m1', 'flood', 37, 13.6, { aim: 1.15, sweep: 0.35, period: 9, r: 21, circuit: 'mast' }), lamp('m2', 'flood', 35, 13.6, { aim: 2.2, r: 18, circuit: 'mast' }), lamp('l2', 'cage', 50.5, 24, { r: 6 }),
    lamp('l3', 'cage', 52, 32.6, { r: 7 }), lamp('s1', 'flood', 84.6, 29.4, { aim: 2.75, sweep: 0.3, period: 8, r: 24, cone: 0.24 }), lamp('l4', 'red', 57, 33.4, { r: 6 }), lamp('l5', 'red', 60, 12.6, { r: 5 }),
    lamp('l6', 'bulb', 96, 32.6, { r: 6.5 }), lamp('arc2', 'arc', 78.2, 10.7, { aim: Math.PI - 0.06, cone: 0.15, sweep: 0.1, period: 7, r: 25, circuit: 'boom' }), lamp('l7', 'cage', 101, 38.6, { r: 6 }),
    lamp('arc1', 'arc', 98, 28.5, { aim: Math.PI - 0.05, cone: 0.24, r: 15, circuit: 'barricade' }), lamp('f1', 'flood', 105.6, 21.4, { aim: 2.45, r: 20 }), lamp('f2', 'flood', 114.4, 21.4, { aim: 0.95, sweep: 0.25, period: 10, r: 18 }), lamp('l8', 'bulb', 110, 16.5, { r: 6 }), lamp('l9', 'red', 121, 10.6, { r: 5 }), lamp('l10', 'sconce', 125.5, 23, { r: 6 }),
    lamp('l11', 'bulb', 139, 21.6, { r: 7 }), lamp('arc4', 'arc', 142.4, 25.6, { aim: 2.88, cone: 0.2, r: 15, circuit: 'lobby', burn: 0.7 }), lamp('l12', 'red', 150.6, 11, { r: 5 }), lamp('arc3', 'arc', 160.6, 13, { aim: Math.PI, cone: 0.13, sweep: 0.55, period: 8, r: 17, circuit: 'towerlamp' }), lamp('l13', 'cage', 160.6, 28, { r: 6 }),
    // Consoles, the crane and its load.
    device('panel', 'con.a', 35.2, 28.8, 'HATCH, PORT', lit('ha')), device('panel', 'con.b', 50.4, 28.8, 'HATCH, STARBOARD', lit('hb')),
    device('breaker', 'brk.mast', 33, 26.4, 'MAST LAMPS', [['toggle', 'mast']]), device('breaker', 'brk.arc', 119.4, 35, 'BARRICADE LAMP', [['toggle', 'barricade']]),
    device('lever', 'storm.a', 128.8, 26.4, 'STORM DOOR', lit('sa', 2.6)), device('lever', 'storm.b', 141.4, 27.4, 'STORM DOOR', lit('sb', 2.6)), device('breaker', 'brk.lobby', 135, 24, 'LOBBY LAMP', [['toggle', 'lobby']]), mark('mStorm', 141.4, 27), device('panel', 'slew', 107.6, 18.8, 'SLEW', lit('slew')), device('lever', 'brake', 103.5, 11.4, 'CRANE BRAKE', lit('slew')),
    { type: 'mover', id: 'swing', kind: 'load', x: 70, y: 32.4, w: 4, h: 3, to: 'swinglow', speed: 0.55, auto: true, pause: 0.4 },
    { type: 'mover', id: 'load', kind: 'load', x: 100, y: 22.5, w: 4, h: 3, to: 'slam', speed: 13 },
    // Keepsakes
    { type: 'memory', id: 'k1', key: 'mem.logbook', x: 22.6, y: 29 }, { type: 'memory', id: 'k2', key: 'mem.chess', x: 118.5, y: 43 }, { type: 'memory', id: 'k3', key: 'mem.glove', x: 79, y: 9 },
    prop('crate', 18.5, 30), prop('barrel', 30, 30), prop('crate', 32, 27), prop('toolbox', 40, 30), prop('crate', 49.3, 39), prop('barrel', 53, 44), prop('crate', 94, 30), prop('barrel', 95.4, 30), prop('fuel', 96.3, 30), prop('crate', 98, 29), prop('crate', 97, 38), prop('fuel', 104.5, 44), prop('gascan', 100.5, 44), prop('chair', 90.8, 44), prop('crate', 121, 30), prop('extinguisher', 111.6, 20), prop('chair', 135, 30), prop('bag', 140, 30), prop('crate', 136.2, 30), prop('crate', 131, 30), prop('fuel', 138.6, 30), deco('sign', 142, 24, 2, 1, text('BOTH')), deco('stripes', 142.4, 29.9, 1, 1),
  ],
  rules: [
    { when: 'flag:bolt', once: false, do: [['flag', 'bolt', false], ['thunder'], ['wait', 10.5], ['flag', 'bolt', true]] },
    { when: 'zone:z.deck', do: [['say', 'weather.wind'], ['intercom', 'pa.weather.1'], ['goal', 'group']] },
    { when: 'zone:z.rail', do: [['say', 'weather.lights']] },
    { when: 'zone:z.chorus', do: [['give', 'chorus'], ['say', 'weather.chorus'], ['objective', 'obj.weather.chorus'], ['checkpoint']] },
    { when: 'threads>=2', do: [['say', 'weather.all'], ['objective', 'obj.weather.levers']] },
    { when: ['threads>=1', '!open:hatch', 'flag:ha'], do: [['say', 'weather.levers']] },
    { when: ['flag:ha', 'flag:hb'], do: [['shake', 0.5], ['open', 'hatch'], ['camera', 'hatchview', 0.9, 2.5], ['intercom', 'pa.weather.2'], ['goal', 'well']] },
    ...seaOpens,
    // The plate wants somebody standing on it. If nobody is left who could, a wave takes the load.
    { when: ['!flag:swing', ...foredeck.map((id) => 'dead:' + id)], do: [['wait', 6], ['thunder'], ['flag', 'swing']] },
    { when: ['zone:z.count', '!dead:brid'], do: [['wait', 6], ['say', 'weather.count']] },
    { when: 'zone:z.well', do: [['camera', 'wellview', 0.72, 3], ['say', 'weather.lightning'], ['goal', 'holdtwo']] },
    { when: 'zone:z.sea0', once: false, do: [['wash', 'net0']] }, { when: 'zone:z.sea1', once: false, do: [['wash', 'net1']] }, { when: 'zone:z.sea2', once: false, do: [['wash', 'net2']] },
    { when: ['zone:z.hold2', '!flag:swing'], do: [['objective', 'obj.weather.crane'], ['say', 'weather.halvard'], ['intercom', 'pa.weather.3'], ['goal', 'behind']] },
    { when: 'eaten:ibrahim', do: [['wait', 3], ['say', 'weather.burner']] },
    { when: 'zone:z.camp', once: false, do: [['checkpoint']] }, { when: 'flag:swing', do: [['wait', 4], ['checkpoint', 'mCamp']] }, { when: 'dead:hawk', do: [['checkpoint']] },
    { when: ['zone:z.fore', '!flag:swing'], do: [['say', 'weather.crane'], ['goal', 'cab']] },
    { when: ['flag:slew', 'zoneany:z.plate'], do: [['flag', 'swing']] },
    { when: 'flag:swing', do: [['music', 'fight'], ['camera', 'bigdoor', 0.75, 4], ['thunder'], ['wait', 0.5], ['toggle', 'load'], ['wait', 1.75], ['break', 'big'], ['shake', 1], ['thunder'], ['wait', 0.4], ['toggle', 'load'], ['intercom', 'pa.weather.4'], ['goal', 'mStorm'], ['objective', 'obj.weather.up']] },
    // Muster A is shut from the inside by two handles that have to go down together: two people, or one very long arm.
    { when: ['flag:sa', 'flag:sb'], do: [['open', 'storm'], ['shake', 0.4], ['goal', 'tower']] },
    { when: 'zone:z.lobby', do: [['intercom', 'pa.weather.5']] }, { when: 'open:storm', do: [['music', 'breath'], ['checkpoint']] },
    { when: 'zone:z.climb', do: [['say', 'weather.climb'], ['music', 'weather']] },
    { when: 'zone:z.tower', do: [['say', 'weather.leave']] },
  ],
  start: [['scene', 'title.weather'], ['engine', false], ['say', 'weather.arrive'], ['goal', 'up'], ['wait', 5], ['flag', 'bolt']],
};
