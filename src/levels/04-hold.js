import { crew } from '../story/crew.js';
import { drawMap, mark, zone, door, human, prop, lamp, deco, device } from './draw.js';

// Deck 4, The Flooded Hold. Left to right along the bottom, then up with the water.
//
//   tween deck (62-128, y 3-13)  <- the end: the sea lifts the hatch cover and you with it       chamber (130-139), Emrys
//   gallery -> dark pool -> dim corridor -> tally shelf -> THE HOLD (61-105) -> bulkhead -> trunk (108-128) -> pump room (128-159)
//
// One sea fills the whole deck. It stands at y = 26 until someone opens both sea valves.
const who = (id) => { const c = crew(id); return { name: c.name, named: true, voice: 'taken.' + id, job: c.job || 'idle', ...(c.weapon === undefined ? {} : { weapon: c.weapon }) }; };
const W = 162, H = 50, SEA = 26;
const d = drawMap(W, H);

// Arrival: a dry pump gallery and a shaft down to black water.
d.box(1, 5, 4, 7, ',').box(4, 4, 21, 11).box(16, 11, 20, 22).box(4, 21, 27, 39);
d.box(9, 33, 13, 39, '#').box(18, 21, 27, 24, '#').box(20, 34, 23, 39, '#');
d.box(4, 21, 6, 23, '#').box(4, 36, 5, 39, '#').box(23, 24, 27, 26, '#').box(24, 26, 27, 27, '#'); // the turn of the hull
d.box(5, 39, 7, 41).box(1, 41, 8, 45); // drowned locker with a keepsake
// The safe place to learn Dim, then a corridor with a lamp looking down it.
d.box(27, 34, 32, 37).box(31, 29, 38, 40).box(38, 33, 57, 36).box(44, 30, 47, 33).box(36, 29, 38, 31, '#').box(31, 38, 33, 40, '#');
// Tally shelf: a pool between two dry ledges.
d.box(42, 17, 60, 29).box(42, 24, 46, 29, '#').box(53, 24, 60, 29, '#').box(48, 29, 52, 33);
d.box(56, 33, 61, 36);
// The hold. A cable duct runs over it to the control booth.
d.box(61, 15, 105, 48).box(61, 15, 75, 18, '#').box(57, 16, 75, 17, ',');
d.box(74, 15, 86, 21, '#').box(75, 16, 85, 20).box(74, 16, 75, 17, ',');
d.box(65, 24, 70, 48, '#').box(65, 43, 70, 46).box(74, 30, 80, 48, '#').box(74, 41, 80, 44).box(85, 36, 89, 48, '#').box(93, 31, 98, 48, '#').box(94, 43, 98, 46);
d.box(86, 34, 89, 36, '#').box(96, 29, 98, 31, '#').box(98, 46, 101, 48, '#').box(80, 46, 83, 48, '#').box(91, 15, 94, 17, '#').box(102, 15, 105, 19, '#'); // odd heights, frames
d.walk(61, 65, 24).walk(70, 105, 24).walk(86, 91, 20).ladder(88, 20, 24);
d.box(85, 17, 86, 20).box(74, 18, 75, 20).box(60, 21, 61, 24);
d.box(105, 21, 128, 24).box(105, 42, 108, 46);
// The trunk: one way through, along a lamp on a failing battery, with a pocket above and a pocket below to wait in.
d.box(108, 42, 127, 46).box(108, 39, 111, 42).box(113, 38, 116, 42).box(118, 46, 121, 48).box(123, 28, 127, 42).box(127, 28, 128, 32);
// Pump room: a dry deck over a sump.
d.box(128, 16, 159, 24).box(128, 27, 159, 48).box(141, 24, 147, 27);
d.box(151, 16, 152, 24, '#').box(151, 17, 152, 19, ',').box(151, 21, 152, 24);
d.box(140, 16, 143, 18, '#').box(156, 16, 159, 17, '#').box(152, 44, 154, 48, '#').box(155, 27, 159, 28, '#');
d.box(133, 36, 139, 48, '#').box(144, 34, 150, 48, '#').box(144, 46, 150, 47, 'n').box(134, 41, 138, 44).box(133, 42, 134, 43, 'n');
// Tween deck, its hatch, the recompression chamber at the end, and a lift shaft with the night at the top of it.
d.box(62, 3, 128, 13).box(66, 3, 67, 13, '#').box(66, 10, 67, 13).walk(90, 98, 13).box(90, 14, 98, 15);
for (const x of [70, 86, 102, 118]) d.box(x, 3, x + 2, 5, '#'); // deck beams
d.box(62, 3, 64, 5, '#').walk(72, 126, 8).ladder(76, 8, 13).ladder(114, 8, 13);
d.box(130, 4, 139, 13).box(132, 1, 137, 4, '~').box(130, 9, 139, 13, '#').box(128, 5, 130, 8);

const text = (t, more) => ({ text: t, ...more });
const rust = [0.42, 0.16, 0.08], blue = [0.1, 0.2, 0.34], green = [0.1, 0.26, 0.2], mustard = [0.5, 0.36, 0.1];
const dress = [
  // Gallery: somebody has been writing down how fast it rises.
  deco('sign', 10, 7, 4, 1, text('BILGE GALLERY')), deco('gauges', 12.5, 8.2, 3, 1), deco('valves', 7, 9, 2, 1), deco('tally', 15.5, 8.5, 2, 1), deco('pipes', 9, 5, 12, 1), deco('buckets', 12, 11), deco('boots', 9.4, 11), deco('vpipes', 19.5, 21, 1, 12), deco('chain', 17, 21, 1, 9), deco('stripes', 15, 11, 2, 1),
  // Dark pool.
  deco('cargo', 11, 33, 3, 2), deco('net', 7, 31, 4, 5), deco('barrels', 15, 39, 3, 2), deco('wires', 14, 24, 8, 2), deco('stain', 22, 30, 3, 4), deco('shipbell', 6, 24), deco('locker', 3.5, 45, 3, 2), deco('scratches', 6, 43, 2, 1),
  // Where Dim is learned: a specimen crate that came aboard with you and was never opened.
  deco('crates', 34.5, 40, 5, 2, text('SPECIMEN')), deco('growth', 35, 40, 5, 3), deco('stripes', 40, 36, 3, 1), deco('arrow', 41, 34.5), deco('vpipes', 45, 33, 1, 3), deco('cables', 50, 34, 8, 1),
  // Tally shelf.
  deco('desk', 56.4, 24, 2, 1), deco('corkboard', 56.5, 21, 3, 2), deco('clock', 54.4, 20), deco('sign', 58.6, 20, 2, 1, text('HOLD 2')), deco('lifering', 43.5, 21), deco('towel', 45, 22, 1, 1), deco('shelf', 58.8, 24, 2, 3), deco('rail', 54, 24, 2, 1), deco('chain', 49.5, 24, 1, 7),
  // The hold: containers, chains, and the numbers painted on her ribs.
  deco('container', 72.4, 48, 5, 4, text('GDN 83', { color: blue, z: -2 })), deco('container', 72, 44, 4, 4, { color: rust, z: -2 }), deco('container', 82.6, 46, 5, 4, text('SALV 07', { color: green, z: -2 })), deco('container', 82, 42, 4, 4, { color: mustard, z: -2 }), deco('container', 91, 48, 4, 5, text('DRY', { color: blue, z: -2 })), deco('container', 102, 48, 5, 4, text('PERPETUA', { color: rust, z: -2 })), deco('container', 101, 44, 5, 4, { color: green, z: -2 }), deco('container', 63, 48, 4, 5, { color: mustard, z: -2 }), deco('container', 77, 30, 5, 4, { color: rust, z: -2 }),
  deco('number', 83, 34, 3, 3, text('2')), deco('chain', 72, 34, 1, 9), deco('chain', 91, 36, 1, 12), deco('net', 100, 33, 4, 7), deco('hook', 82, 27, 1, 3), deco('barrels', 91, 48, 3, 1), deco('crates', 72, 48, 3, 2), deco('rail', 80, 24, 10, 1), deco('rail', 100, 24, 8, 1), deco('stripes', 95.5, 23.9, 3, 1), deco('sign', 104, 38, 2, 1, text('TO PUMPS')), deco('growth', 78, 44, 3, 2),
  // Booth.
  deco('console', 80, 20, 5, 1), deco('screen', 80.6, 18, 2, 1), deco('photos', 83.4, 17.6, 2, 1), deco('mirror', 76.4, 17.6), deco('cot', 83.8, 20, 2, 1),
  // Trunk and pump room.
  deco('pipes', 118, 43, 14, 1), deco('stain', 116, 45, 4, 2), deco('stripes', 109, 46, 2, 1), deco('vpipes', 124, 42, 1, 13), deco('growth', 109.6, 41.5, 2, 2), deco('photo', 113, 22.5), deco('pipes', 117, 21.6, 18, 1), deco('mop', 122, 24),
  deco('pump', 134, 24, 3, 2), deco('pump', 149.5, 24, 2, 2), deco('fusebox', 149.6, 22), deco('gauges', 137, 21.6, 4, 1), deco('sign', 139, 19.4, 5, 1, text('SEA SUCTION')), deco('whiteboard', 142, 21.8, 3, 2), deco('valves', 131, 21, 3, 1), deco('generator', 136, 36, 5, 3), deco('vpipes', 136, 48, 4, 12), deco('boiler', 147, 34, 4, 4), deco('hose', 153.4, 22), deco('arrow', 151, 44), deco('stripes', 155, 47.6, 4, 1), deco('growth', 130, 47.6, 3, 2),
  // Tween deck.
  deco('tarp', 75, 7, 5, 4), deco('cargo', 71, 13, 4, 3), deco('crates', 81, 13, 4, 3, text('RATIONS')), deco('barrels', 110.5, 13, 3, 2), deco('winch', 88, 13, 2, 2), deco('stripes', 94, 13, 8, 1), deco('chain', 92, 8, 1, 5), deco('chain', 97, 9, 1, 6), deco('lifering', 101, 7), deco('rail', 86, 8, 14, 1), deco('rail', 106, 8, 12, 1), deco('sign', 124, 11, 5, 1, text('CHAMBER')), deco('arrow', 126.6, 9.8), deco('sign', 69, 9.4, 3, 1, text('CHAMBER LOCK')), deco('gauges', 64.6, 8.6, 2, 1), deco('window', 119, 11, 4, 2), deco('shelf', 64, 13, 3, 4), deco('crib', 63, 13),
  // The chamber where it is quiet.
  deco('bell', 132.8, 9, 3, 3), deco('gauges', 133, 6.4, 2, 1), deco('cot', 135.5, 9, 2, 1), deco('photo', 138.3, 6.2), deco('cross', 131, 6), deco('candles', 137.8, 9),
];

export default {
  id: 'hold', deck: 4, name: 'The Flooded Hold', theme: 'hold',
  floorMass: 5, startMass: 5, maxMass: 9, unlock: ['reach', 'hum', 'thread', 'surge'],
  ambient: [0.012, 0.02, 0.03], look: { haze: 1.6, wet: 0.8 },
  map: d.rows(), legend: {},
  waters: [{ id: 'sea', x0: 1, y0: 3, x1: 159, y1: 48, level: SEA }],
  entities: [
    ...dress,
    { type: 'spawn', x: 2.5, y: 6 }, { type: 'exit', id: 'out', to: 'dive', x: 134.5, y: 1.8, w: 5, h: 1 },
    { type: 'nest', id: 'n1', x: 8, y: 9.6 }, { type: 'nest', id: 'n2', x: 44, y: 22.6 }, { type: 'nest', id: 'nb', x: 77, y: 42.6 }, { type: 'nest', id: 'n3', x: 109.5, y: 40.4 }, { type: 'nest', id: 'n5', x: 129.5, y: 46.6 }, { type: 'nest', id: 'n6', x: 94.8, y: 29.4 }, { type: 'nest', id: 'n4', x: 131.2, y: 7.4 },
    mark('shaft', 18, 16), mark('dimroom', 34.5, 36), mark('shelf', 49.5, 27), mark('holdview', 83, 28), mark('atwheel', 103.4, 40), mark('trunk', 125, 36), mark('sump', 142, 32), mark('floodview', 94, 14), mark('chamber', 135.5, 8),
    mark('r1', 72, 36), mark('r2', 82, 32), mark('r3', 91, 34), mark('r4', 100, 40), mark('c1', 64, 24), mark('c2', 86, 24), mark('c3', 92, 24), mark('c4', 103, 24), mark('c5', 96, 24), mark('p1', 130, 24), mark('p2', 139, 24), mark('q1', 111, 24), mark('q2', 126, 24), mark('t4', 107, 13), mark('t5', 122, 13), mark('t1', 80, 8), mark('t2', 104, 8), mark('t3', 122, 8),
    zone('z.pool', 14, 24, 22, 30), zone('z.dim', 32, 33, 38, 40), zone('z.lit', 38, 33, 43, 36), zone('z.past', 56, 33, 60, 36), zone('z.shelf', 47, 20, 53, 29), zone('z.hold', 61, 26, 65, 48), zone('z.booth', 75, 16, 85, 20), zone('z.wheel', 98, 37, 105, 47), zone('z.switch', 84, 18, 98, 28), zone('z.trunk', 108, 38, 113, 46), zone('z.pump', 128, 28, 133, 48), zone('z.deck', 128, 16, 151, 24), zone('z.tween', 68, 3, 128, 13), zone('z.lift', 130, 3, 139, 9), zone('z.hull', 1, 40, 8, 45), zone('z.bet', 61, 15, 74, 26),
    // Doors
    door('d1', 'clear', 60, 21, 61, 24, { color: 'orange' }), door('g1', 'grate', 57, 33, 58, 36), door('g2', 'grate', 74, 16, 75, 17), door('win', 'glass', 74, 18, 75, 20), door('d2', 'slide', 85, 17, 86, 20),
    door('pd', 'clear', 106, 21, 107, 24, { color: 'navy' }), door('bk', 'bulk', 106, 42, 107, 46), door('d3', 'slide', 151, 21, 152, 24), door('g3', 'grate', 151, 17, 152, 19),
    door('cover', 'bulk', 90, 14, 98, 15), door('store', 'plank', 66, 10, 67, 13), door('box', 'plank', 97, 43, 98, 46), door('gate', 'grate', 128, 5, 129, 8), door('airlock', 'bulk', 129, 5, 130, 8), device('lever', 'lockLever', 64.6, 10.4, 'CHAMBER LOCK', [['open', 'airlock'], ['shake', 0.2]], { once: true }), mark('atlock', 64.5, 11), mark('w3', 71, 13), mark('w4', 83, 13), human('t.harp3', 'guard', 73, 13, { job: 'patrol', patrol: ['w3', 'w4'], face: 1 }), human('t.store', 'tech', 63.4, 13, { job: 'work', face: 1 }),
    // People
    human('gauge', 'hand', 14, 11, { job: 'sit', face: -1 }),
    human('sione', 'hand', 57.2, 24, { ...who('sione'), job: 'chat', pal: 'checker', face: -1 }), human('checker', 'tech', 55.4, 24, { job: 'chat', pal: 'sione', face: 1 }),
    human('rui', 'hand', 67.5, 24, who('rui')), human('harp1', 'guard', 80, 24, { job: 'patrol', patrol: ['c1', 'c2'] }), human('harp2', 'guard', 98, 24, { job: 'patrol', patrol: ['c4', 'c5'] }),
    human('ottilie', 'operator', 80, 20, who('ottilie')), { type: 'rov', id: 'rov', operator: 'ottilie', console: 'booth.rov', patrol: ['r1', 'r2', 'r3', 'r4', 'r3', 'r2'], x: 82.5, y: 33 },
    human('runner', 'hand', 118, 24, { job: 'carry', carries: 'toolbox', patrol: ['q1', 'q2'] }), human('haru', 'tech', 138, 24, who('haru')), human('burner1', 'burner', 132, 24, { job: 'patrol', patrol: ['p1', 'p2'] }), human('imke', 'officer', 92.5, 24, { ...who('imke'), face: -1 }), human('hider', 'hand', 156, 24, { job: 'idle', face: -1 }),
    human('t.harp1', 'guard', 84, 13, { job: 'guard' }), human('t.harp2', 'guard', 103, 13, { job: 'guard', face: -1 }), human('t.hand', 'hand', 108, 13, { job: 'carry', patrol: ['t4', 't5'] }), human('t.hand2', 'hand', 118, 8, { job: 'idle', face: -1 }),
    human('emrys', 'hand', 135.5, 9, who('emrys')),
    // Light
    lamp('l1', 'bulb', 13, 4.6, { r: 7 }), lamp('l2', 'cage', 18, 13, { r: 5 }), lamp('l12', 'flood', 9.4, 21.5, { aim: 1.2, sweep: 0.12, period: 13, r: 19, cone: 0.3 }), lamp('l13', 'red', 26.4, 30, { r: 6 }), lamp('l14', 'bulb', 31.6, 30, { r: 6 }),
    lamp('a0', 'arc', 56.4, 33.6, { aim: Math.PI - 0.06, cone: 0.17, r: 16, burn: 0.55 }),
    lamp('l3', 'bulb', 56.5, 18, { r: 7 }), lamp('l4', 'cage', 80, 16.5, { r: 5 }), lamp('scr', 'screen', 80.6, 18.4, {}),
    lamp('a1', 'arc', 70.6, 23.4, { aim: 1.35, sweep: 0.3, period: 9, cone: 0.24, r: 22, circuit: 'arcs' }), lamp('a2', 'arc', 84, 25.3, { aim: 1.57, sweep: 0.6, period: 11, cone: 0.24, r: 22, circuit: 'arcs' }), lamp('a3', 'arc', 101.5, 25.3, { aim: 1.57, sweep: 0.3, period: 8, cone: 0.26, r: 23, circuit: 'arcs' }),
    lamp('l5', 'cage', 66, 18.5, { r: 7 }), lamp('l6', 'cage', 100, 16, { r: 6 }),
    lamp('l11', 'cage', 113, 21.5, { r: 5 }), lamp('b1', 'arc', 126.4, 43.2, { aim: Math.PI + 0.02, cone: 0.17, r: 19, circuit: 'trunklamp' }), lamp('l15', 'cage', 131, 28, { r: 9 }), lamp('l16', 'red', 157, 40, { r: 6 }), lamp('l7', 'flood', 129, 16.6, { aim: 0.6, r: 14 }), lamp('l8', 'bulb', 154.5, 16.8, { r: 6 }), lamp('a4', 'arc', 158, 28.6, { aim: 2.45, sweep: 0.35, period: 8, cone: 0.25, r: 20, circuit: 'sumplamp' }),
    lamp('a5', 'arc', 86, 12.3, { burn: 0.6, aim: 0, cone: 0.2, r: 13, circuit: 'tier2' }), lamp('a6', 'arc', 102, 12.3, { burn: 0.6, aim: Math.PI, cone: 0.2, r: 13, circuit: 'tier2' }), lamp('a7', 'arc', 108, 3.6, { aim: 2.2, sweep: 0.6, period: 7, cone: 0.24, r: 14, circuit: 'tier3' }), lamp('l17', 'bulb', 137.4, 4.7, { r: 6 }), lamp('l9', 'flood', 126, 3.6, { aim: 2.6, r: 15 }), lamp('l10', 'red', 80, 3.6, { r: 7 }), lamp('a8', 'arc', 75, 3.6, { aim: 1.57, sweep: 0.75, period: 8, cone: 0.24, r: 13, circuit: 'stores' }), lamp('l18', 'cage', 64.6, 5.5, { r: 5 }),
    // Hands-on things
    device('panel', 'booth.lamps', 77.4, 18.8, 'ARC LAMPS', [['toggle', 'arcs'], ['flag', 'lampsout']]), device('panel', 'booth.rov', 80, 18.8, 'BISCUIT', []), device('panel', 'booth.door', 82.8, 18.8, 'PUMP ROOM DOORS', [['flag', 'pumpopen'], ['open', 'bk'], ['open', 'pd']]),
    device('breaker', 'brk.arcs', 90, 22.6, 'ARC LAMPS', [['toggle', 'arcs'], ['flag', 'lampsout']]), device('panel', 'lock.door', 109.5, 22.6, 'BULKHEAD', [['flag', 'pumpopen'], ['open', 'bk']]), device('valve', 'wheel', 104.4, 40, 'BULKHEAD', [['flag', 'pumpopen'], ['open', 'bk']]),
    device('panel', 'floodpanel', 139, 22.6, 'FLOOD CONTROL', [['flag', 'v1'], ['flag', 'v2']], { once: true }), device('valve', 'sv1', 157.4, 45.5, 'SEA VALVE', [['flag', 'v1']], { once: true }), device('valve', 'sv2', 158.4, 22.4, 'SEA VALVE', [['flag', 'v2']], { once: true }),
    device('breaker', 'brk.sump', 148.5, 22.6, 'SUMP LAMP', [['toggle', 'sumplamp']]), device('breaker', 'brk.top', 124.5, 6.4, 'DECK LAMPS', [['toggle', 'tier3']]),
    // Keepsakes
    { type: 'memory', id: 'k1', key: 'mem.present', x: 2.5, y: 44 }, { type: 'memory', id: 'k2', key: 'mem.bet', x: 136, y: 43 }, { type: 'memory', id: 'k3', key: 'mem.biscuit', x: 95, y: 45 }, { type: 'egg', id: 'spare', x: 63.5, y: 12 }, { type: 'egg', id: 'piece', x: 35, y: 38 },
    // Loose cargo
    prop('barrel', 22, 27), prop('fuel', 7, 27), prop('crate', 11, 33), prop('crate', 22, 29), prop('fuel', 24, 38), prop('crate', 66, 24), prop('crate', 76, 30), prop('fuel', 78, 30), prop('crate', 87, 34), prop('barrel', 94.4, 31), prop('crate', 96, 24), prop('toolbox', 63, 24), prop('fuel', 135, 36), prop('crate', 110, 24), prop('toolbox', 119, 24), prop('chair', 57, 24), prop('crate', 146, 34), prop('extinguisher', 84, 20), prop('crate', 74, 13), prop('fuel', 99, 13), prop('crate', 106, 13), prop('barrel', 120, 13),
  ],
  rules: [
    { when: 'zone:z.pool', do: [['say', 'hold.swim'], ['goal', 'dimroom']] },
    { when: 'zone:z.hull', do: [['say', 'hold.hull']] },
    { when: 'zone:z.dim', do: [['give', 'dim'], ['say', 'hold.dim'], ['objective', 'obj.hold.dim'], ['goal', 'shelf'], ['checkpoint']] },
    { when: 'zone:z.lit', do: [['say', 'hold.arc']] },
    { when: 'zone:z.shelf', do: [['intercom', 'pa.hold.2'], ['goal', 'atwheel']] },
    { when: 'zone:z.hold', do: [['objective', 'obj.hold.breaker'], ['camera', 'holdview', 0.7, 3.5], ['say', 'hold.robot']] },
    { when: 'zone:z.bet', do: [['say', 'hold.bet']] },
    { when: 'zone:z.booth', do: [['say', 'hold.operator']] },
    { when: ['zone:z.switch', '!flag:lampsout'], do: [['say', 'hold.breaker']] },
    { when: 'flag:lampsout', do: [['wait', 2], ['intercom', 'pa.hold.3']] },
    { when: ['zone:z.switch', '!dead:imke'], do: [['wait', 5], ['say', 'hold.officer']] },
    { when: 'zone:z.wheel', do: [['checkpoint']] },
    { when: 'flag:pumpopen', do: [['shake', 0.3], ['goal', 'trunk']] },
    { when: 'zone:z.trunk', do: [['goal', 'sump'], ['flag', 'blink']] },
    // The trunk lamp dies and comes back. Two seconds of dark are enough to reach the next pocket.
    { when: ['flag:blink', '!flag:rising'], once: false, do: [['off', 'trunklamp'], ['wait', 2], ['on', 'trunklamp'], ['wait', 3], ['flag', 'blink', false], ['wait', 0.1], ['flag', 'blink', true]] },
    { when: 'zone:z.pump', do: [['objective', 'obj.hold.water'], ['say', 'hold.flood'], ['goal', 'sv1']] },
    { when: ['flag:v1', '!flag:v2'], do: [['shake', 0.3], ['goal', 'sv2']] },
    { when: ['flag:v2', '!flag:v1'], do: [['shake', 0.3], ['goal', 'sv1']] },
    { when: ['flag:v1', 'flag:v2'], do: [
      ['flag', 'rising'], ['goal', 'floodview'], ['music', 'flood'], ['shake', 0.7], ['alarm', true], ['open', 'bk'], ['open', 'pd'], ['water', 'sea', 15, 0.6],
      ['wait', 1.5], ['off', 'arcs'], ['off', 'sumplamp'], ['off', 'trunklamp'], ['intercom', 'pa.hold.4'],
      ['wait', 6], ['off', 'trunklamp'], ['wait', 10], ['shake', 0.8], ['open', 'cover'], ['goto', 't.harp1', 't1'], ['goto', 't.harp2', 't3'], ['goto', 't.hand', 't2'],
      ['wait', 2], ['water', 'sea', 9, 0.45], ['wait', 6], ['off', 'tier2'], ['shake', 0.5],
    ] },
    { when: 'zone:z.tween', do: [['objective', 'obj.hold.hum'], ['goal', 'atlock'], ['intercom', 'pa.hold.5']] },
    // The chamber is locked from the stores at the other end of the deck. One more lamp to cross in the dark, there and back.
    { when: 'used:lockLever', do: [['goal', 'chamber'], ['checkpoint']] },
    { when: 'zone:z.lift', do: [['alarm', false], ['music', 'breath'], ['say', 'hold.hum']] },
    { when: 'held:emrys', do: [['say', 'hold.emrys'], ['wait', 4], ['exit', 'dive']] },
    { when: 'eaten:emrys', do: [['wait', 4], ['exit', 'dive']] },
    { when: ['dead:emrys', '!eaten:emrys'], do: [['say', 'hold.leave'], ['wait', 4], ['exit', 'dive']] },
  ],
  start: [['scene', 'title.hold'], ['engine', false], ['say', 'hold.arrive'], ['goal', 'shaft'], ['wait', 6], ['intercom', 'pa.hold.1']],
};
