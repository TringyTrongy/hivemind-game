import { cast } from './cast.js';
import { drawMap, mark, zone, door, human, prop, lamp, deco, device } from './draw.js';

// Deck 7, All Hands. Threads are free now: gather everyone who is left, walk them to the moon pool, open it, go home.
//
//   dry store -> dive prep (door: 3 people) -> gallery over the flooded bilge (the body opens doors for the people above)
//   -> stairwell -> lamp room (4 frightened guards, door: 5 people) -> THE MOON POOL (6 chains) -> the sea under the ship
//
// The crowd rules are in src/sim/finale.js. Every door also opens for a body with nobody left: ducts, levers, chains.
const W = 150, H = 106, SEA = 32;
const d = drawMap(W, H);

// Dry store at the foot of the lift trunk, dive prep, the duct over the first door.
d.box(3, 1, 9, 15).box(9, 8, 25, 15).box(25, 11, 26, 15).box(26, 7, 46, 15).box(33, 5, 40, 7).box(46, 11, 47, 15);
d.box(41, 6, 43, 7, ',').box(41, 3, 55, 5, ',').box(41, 5, 43, 6, ',').box(53, 5, 55, 8, ',');
// The gallery and the bilge under it. Water, and two holes the body fits through.
d.box(47, 8, 84, 15).box(56, 8, 57, 11, '#').box(66, 8, 67, 11, '#');
d.box(49, 15, 53, 18).walk(49, 53, 15).box(49, 18, 76, 25).box(60, 18, 61, 21, '#').box(69, 22, 70, 25, '#').box(71, 15, 75, 18).walk(71, 75, 15);
// A bread store off the stairwell, jammed when she rolled: people in the dark who heard you coming.
d.box(84, 11, 86, 15).box(86, 9, 98, 15).box(94, 9, 98, 11, '#');
// Stairwell and lamp room.
d.box(76, 8, 84, 28).walk(76, 84, 15).walk(77, 83, 21).ladder(80, 15, 28).box(84, 24, 85, 28).box(85, 19, 105, 28).box(89, 17, 97, 19).box(105, 24, 106, 28);
d.box(100, 18, 102, 19, ',').box(100, 16, 106, 18, ',');
// The moon pool: a tall middle, lower sides, a bridge over the water, a lattice to hold on to.
d.box(106, 13, 115, 28).box(115, 5, 137, 28).box(137, 11, 147, 28).box(119, 28, 133, 37);
d.walk(116, 136, 21).ladder(117, 21, 28).ladder(135, 21, 28).walk(108, 115, 18).walk(138, 146, 17).box(122, 6, 130, 20, '%').box(121, 9, 131, 10, '%').box(121, 15, 131, 16, '%');
// Under the hull there is no floor. The Sill is on the right; past it the trench.
d.box(0, 37, W, H, '~');
for (let r = 46; r < H; r++) {
  const bump = Math.round(Math.sin(r * 0.9) * 1.6 + Math.sin(r * 0.37) * 2.2), left = Math.min(106, Math.max(0, (r - 48) * 3.6)), ledge = r < 62 ? 0 : r < 66 ? 22 : 13 + (r - 66) * 0.12;
  if (left) d.box(0, r, Math.round(left) + bump, r + 1, '#');
  if (ledge) d.box(W - Math.round(ledge) - Math.max(0, bump), r, W, r + 1, '#');
}
d.box(0, H - 1, W, H, '#');

const calm = (id, kind, x, y, more) => human(id, kind, x, y, { calm: true, ...more });
const crew = (id, x, y, more) => cast(id, x, y, { job: 'idle', calm: true, ...more });
// Two who hid until somebody was needed.
const late = (id, kind, at) => ({ type: 'human', id, kind, at, calm: true });
const post = (id, group, x, floor) => ({ ...zone(id, x - 0.8, floor - 2.5, x + 0.8, floor), station: group });
const plate = (id, group, x, floor) => [post(id, group, x, floor), lamp(id + '.lamp', 'screen', x, floor - 3.2, { r: 3, on: false, color: 'cold' }), deco('stripes', x, floor, 2, 1)];
const chain = (id, x, floor, ceil) => [post(id, 'chains', x, floor), device('lever', id + '.chain', x, floor - 3, 'CHAIN', [['shake', 0.2]], { once: true }), lamp(id + '.lamp', 'screen', x, floor - 4.4, { r: 3.4, on: false, color: 'cold' }), deco('chain', x + 0.5, floor - 3.5, 1, floor - 3.5 - ceil), deco('winch', x, floor)];

export default {
  id: 'moonpool', deck: 7, name: 'All Hands', theme: 'moonpool',
  floorMass: 8, startMass: 8, pulls: { chains: 'floor' }, unlock: ['reach', 'hum', 'thread', 'surge', 'dim', 'chorus', 'allhands'],
  ambient: [0.014, 0.024, 0.036], look: { haze: 1.8, wet: 1, sway: 0.3, dress: 0.8, rain: 0 },
  map: d.rows(), legend: {},
  waters: [{ id: 'bilge', x0: 49, y0: 15, x1: 76, y1: 25, level: 19 }, { id: 'sea', x0: 0, y0: 28, x1: W, y1: H, level: SEA }],
  entities: [
    { type: 'spawn', x: 6, y: 3 }, { type: 'nest', id: 'n1', x: 5, y: 13.4, r: 8 }, { type: 'nest', id: 'n2', x: 74.5, y: 23.4, r: 9 }, { type: 'nest', id: 'n3', x: 86.5, y: 26.6, r: 7 }, { type: 'nest', id: 'n4', x: 109, y: 16.6, r: 6 },
    mark('g.store', 17, 13), mark('g.prep', 36, 13), mark('g.gallery', 51, 13), mark('g.stairs', 80, 13), mark('g.lamps', 95, 25), mark('g.hall', 113, 25), mark('g.pool', 126, 29), mark('g.home', 126, 98), mark('v.pool', 126, 25), mark('g.bilge', 63, 23), mark('hide1', 108.6, 27.5), mark('hide2', 145.5, 27.5), mark('w1', 111, 27), mark('w2', 141, 27),
    zone('z.store', 11, 8, 25, 15), zone('z.prep', 27, 7, 46, 15), zone('z.gallery', 47, 8, 56, 15), zone('z.bilge', 49, 18, 76, 25), zone('z.stairs', 76, 8, 84, 28), zone('z.lamps', 84, 17, 105, 28), zone('z.hall', 106, 5, 147, 28), zone('z.deep', 60, 60, 150, 70), zone('z.home', 90, 95, 150, 105),
    { ...zone('z.pool', 119, 28, 133, 30), pool: true, under: 8 },

    // Doors. The first two wait for a crowd; the valves in the bilge work the next two.
    door('gate3', 'bulk', 46, 11, 47, 15), door('v1', 'bulk', 56, 11, 57, 15), door('v2', 'bulk', 66, 11, 67, 15), door('gate5', 'bulk', 105, 24, 106, 28), door('jam', 'heavy', 84, 11, 85, 15), door('gr1', 'grate', 41, 6, 43, 7), door('gr2', 'grate', 53, 7, 55, 8), door('gr3', 'grate', 100, 18, 102, 19), door('gr4', 'grate', 105, 16, 106, 18),
    door('floor', 'bulk', 119, 30, 133, 31),
    device('valve', 'val1', 58, 20, 'GALLERY DOOR 1', [['open', 'v1']]), device('valve', 'val2', 65, 23, 'GALLERY DOOR 2', [['open', 'v2']]), device('lever', 'back3', 49, 12.5, 'DIVE PREP DOOR', [['open', 'gate3']]), device('lever', 'back5', 108, 24, 'POOL DOOR', [['open', 'gate5']]),
    ...plate('p1', 'three', 30, 15), ...plate('p2', 'three', 36.5, 15), ...plate('p3', 'three', 43.5, 15),
    ...plate('q1', 'five', 88, 28), ...plate('q2', 'five', 91.5, 28), ...plate('q3', 'five', 95, 28), ...plate('q4', 'five', 98.5, 28), ...plate('q5', 'five', 102, 28),
    ...chain('c1', 109.5, 28, 13), ...chain('c2', 112.2, 28, 13), ...chain('c3', 115, 28, 5), ...chain('c4', 138, 28, 11), ...chain('c5', 141, 28, 11), ...chain('c6', 144, 28, 11),

    // Whoever is still alive. Those without a name are always here.
    calm('store1', 'hand', 14, 15, { job: 'sit' }), calm('store2', 'cook', 15.6, 15, { job: 'sit', face: -1 }), crew('dragan', 20, 15, { job: 'sit' }), crew('marisol', 21.4, 15, { job: 'sit', face: -1 }), crew('nilo', 22.8, 15, { face: -1 }),
    calm('prep1', 'tech', 38, 15, { job: 'work' }), crew('farida', 33, 15, { face: 1 }), crew('emrys', 34.4, 15, { job: 'sit', face: 1 }), crew('carys', 35.6, 15, { kind: 'hand', weapon: null, face: -1 }), crew('zainab', 41, 15, { job: 'sit' }),
    calm('gal1', 'hand', 61.5, 15, { job: 'sit' }), crew('rui', 62.9, 15, { face: -1 }), crew('sione', 64, 15, { face: -1 }), crew('lindiwe', 70.5, 15, { face: 1 }),
    crew('arul', 82.5, 28, { job: 'sit', face: -1 }), crew('ruta', 81.6, 28, { face: 1 }),
    calm('jam1', 'cook', 90, 15, { job: 'sit' }), calm('jam2', 'hand', 91.4, 15, { job: 'sit', face: -1 }), calm('jam3', 'tech', 95, 15, { face: -1 }),
    human('gun1', 'guard', 96.5, 28, { job: 'guard', face: -1 }), human('gun2', 'guard', 99, 28, { job: 'guard', face: -1 }), cast('hollis', 101, 28, { job: 'guard', face: -1 }), crew('halvard', 103, 28, { weapon: null, face: -1 }),
    crew('anselm', 116.4, 28, { job: 'sit', face: 1 }), crew('brid', 111, 28, { face: 1 }), crew('hanneke', 126, 21, { face: 1 }), crew('captain', 138.6, 28, { weapon: null, face: -1 }), crew('nazim', 137.4, 28, { face: -1 }), crew('win', 140, 28, { face: -1 }), crew('cosmin', 141.4, 28, { face: -1 }), crew('imke', 142.6, 28, { face: -1 }),

    // Light: a last few lamps of theirs, and more and more of ours from below
    lamp('l1', 'candle', 18, 14, { r: 5 }), lamp('l2', 'cage', 29, 7.6, { r: 6 }), lamp('l3', 'bulb', 44, 7.6, { r: 6 }), lamp('b1', 'glow', 51, 24.4, { color: 'cold', r: 9 }), lamp('b2', 'glow', 63, 24.4, { color: 'cold', r: 8 }), lamp('b3', 'glow', 73, 24.4, { color: 'cold', r: 9 }), lamp('l4', 'cage', 62, 8.6, { r: 6 }), lamp('l5', 'cage', 79, 8.6, { r: 6 }), lamp('l6', 'red', 83.4, 23, { r: 5 }),
    lamp('l7', 'flood', 103.5, 19.6, { aim: 2.6, r: 17, circuit: 'lamps' }), lamp('l8', 'bulb', 93, 17.6, { r: 7, circuit: 'lamps' }), lamp('h1', 'cage', 110.5, 13.6, { r: 8, circuit: 'hall' }), lamp('h2', 'flood', 117, 5.6, { aim: 1.2, r: 18, circuit: 'hall' }), lamp('h3', 'flood', 135, 5.6, { aim: 1.94, r: 18, circuit: 'hall' }), lamp('h4', 'cage', 142, 11.6, { r: 8, circuit: 'hall' }),
    lamp('s1', 'glow', 121, 35.5, { color: 'cold', r: 11 }), lamp('s2', 'glow', 131, 35.5, { color: 'cold', r: 11 }), lamp('s3', 'glow', 121, 102, { color: 'ghost', r: 26 }), lamp('s4', 'glow', 112, 92, { color: 'violet', r: 14 }), lamp('s5', 'glow', 131, 82, { color: 'cold', r: 14 }), lamp('s6', 'glow', 124, 60, { color: 'violet', r: 16 }), lamp('s7', 'glow', 128, 46, { color: [0.1, 0.3, 0.6], r: 18 }), lamp('s8', 'glow', 112, 74, { color: 'cold', r: 15 }),

    lamp('l9', 'candle', 90.7, 14, { r: 5 }),
    // Things left lying about
    prop('bag', 88, 15), prop('bottle', 92.6, 15), prop('crate', 96.6, 15), deco('sacks', 93.4, 15, 2, 1), deco('shelf', 88.4, 15, 2, 3), deco('sign', 82, 10.4, 2, 1, { text: 'BREAD' }), deco('laundry', 90.5, 10.6, 5, 1), deco('scratches', 86.6, 13),
    prop('crate', 11, 15), prop('bottle', 17, 15), prop('bag', 24, 15), prop('chair', 28, 15), prop('toolbox', 45, 15), prop('bucket', 60, 15), prop('bag', 69, 15), prop('crate', 94.6, 28), prop('crate', 93.6, 28), prop('barrel', 86, 28), prop('chair', 110.6, 28), prop('bucket', 146, 28), prop('crate', 145, 17),
    { type: 'memory', id: 'mem1', key: 'mem.crewlist', x: 24, y: 9.4 }, { type: 'memory', id: 'mem2', key: 'mem.ping', x: 63, y: 23.6 }, { type: 'memory', id: 'mem3', key: 'mem.stool', x: 111.5, y: 16.6 },

    // Dressing
    deco('shelf', 11.5, 15, 3, 3), deco('sacks', 24, 15, 2, 1), deco('crib', 18, 15), deco('laundry', 20, 9, 5, 1), deco('photos', 13, 11, 2, 1), deco('suitrack', 28, 15, 3, 3), deco('suitrack', 32, 15, 2, 3), deco('sign', 44, 10.4, 3, 1, { text: 'THREE TO OPEN' }), deco('lifering', 40, 10), deco('bench', 34.5, 15, 3, 1), deco('hose', 37, 6), deco('cylinders', 40, 15, 2, 2),
    deco('rail', 61, 15, 8, 1), deco('pipes', 63, 9, 14, 1), deco('valves', 58, 20), deco('growth', 53, 23, 4, 2), deco('growth', 66, 20, 4, 2), deco('growth', 74, 19, 2, 3), deco('vpipes', 83, 18, 1, 14), deco('number', 78, 18, 2, 2, { text: '7' }), deco('sign', 100, 21, 4, 1, { text: 'FIVE TO OPEN' }), deco('rack', 90, 28, 3, 3), deco('cot', 87.4, 28), deco('gauges', 98, 22, 2, 1),
    deco('bell', 130, 21, 3, 4), deco('hook', 126, 9, 1, 4), deco('stool', 116.4, 28), deco('console', 107.4, 28), deco('net', 142, 14, 5, 3), deco('banner', 126, 6, 8, 1, { text: 'PERPETUA' }), deco('chain', 120.5, 14, 1, 9), deco('chain', 132, 12, 1, 7), deco('buoy', 146, 28), deco('stripes', 126, 28, 14, 1),
    deco('colony', 126, 88, 30, 16), deco('colony', 100, 60, 26, 12, { z: -2.5 }), deco('wreck', 136, 62, 8, 4), deco('vents', 131, 62, 3, 5), deco('kelp', 144, 62, 3, 6), deco('bones', 146, 62, 6, 2), deco('growth', 114, 90, 6, 4), deco('growth', 133, 80, 3, 5), deco('rocks', 141, 62, 4, 2),
  ],
  start: [['scene', 'title.hands'], ['engine', false], ['give', 'allhands'], ['say', 'hands.arrive'], ['music', 'hands'], ['objective', 'obj.hands.gather'], ['goal', 'g.store'], ['wait', 6], ['intercom', 'pa.hands.1']],
  rules: [
    { when: 'zone:z.store', do: [['say', 'hands.gather']] },
    { when: 'zone:z.prep', do: [['goal', 'g.prep']] },
    { when: 'flag:three', do: [['open', 'gate3'], ['shake', 0.2], ['goal', 'g.gallery']] },
    { when: 'zone:z.gallery', do: [['goal', 'g.bilge']] },
    { when: ['used:val1', 'used:val2'], do: [['goal', 'g.stairs']] },
    { when: 'zone:z.stairs', do: [['goal', 'g.lamps'], ['intercom', 'pa.hands.2']] },
    { when: 'flag:five', do: [['open', 'gate5'], ['off', 'lamps'], ['goal', 'g.hall']] },
    { when: 'zone:z.hall', do: [['say', 'hands.anselm'], ['objective', 'obj.hands.doors'], ['goal', 'g.hall'], ['music', 'pool'], ['wait', 5], ['say', 'hands.chains']] },
    { when: ['zone:z.hall', 'threads<=3'], do: [['wait', 3], ['spawn', late('late1', 'hand', 'hide1')], ['spawn', late('late2', 'tech', 'hide2')], ['wait', 0.5], ['goto', 'late1', 'w1'], ['goto', 'late2', 'w2']] },
    { when: 'flag:chains', do: [['camera', 'v.pool', 0.62, 7], ['wait', 1.2], ['off', 'hall'], ['shake', 0.6], ['wait', 1], ['open', 'floor'], ['music', 'choir'], ['water', 'sea', 29.6, 0.5], ['say', 'hands.open'], ['flag', 'open'], ['objective', 'obj.hands.choose'], ['goal', 'g.pool'], ['checkpoint'], ['wait', 6], ['say', 'hands.choice'], ['intercom', 'pa.hands.3']] },
    { when: ['flag:open', 'alldead:all'], do: [['say', 'hands.nobody']] },
    { when: 'flag:let1', do: [['say', 'hands.let']] }, { when: 'flag:let2', do: [['say', 'hands.let2']] }, { when: 'flag:let3', do: [['say', 'hands.let3']] }, { when: 'flag:letall', do: [['wait', 1.5], ['say', 'hands.letlast']] },
    { when: 'flag:under', do: [['goal', 'g.home']] },
    { when: ['flag:under', 'threads>=1'], do: [['say', 'hands.hold']] },
    { when: 'zone:z.deep', do: [['say', 'hands.home'], ['music', 'home']] },
    // The scene stops the clock; the interface adds the last card and the credits after the exit.
    { when: ['zone:z.home', 'threads>=1'], do: [['flag', 'ending.take'], ['scene', 'end.hold'], ['wait', 2.5], ['exit', null]] },
    { when: ['zone:z.home', 'threads<=0', 'flag:let1', '!flag:ending.take'], do: [['flag', 'ending.release'], ['scene', 'end.letgo'], ['wait', 2.5], ['exit', null]] },
    { when: ['zone:z.home', 'threads<=0', '!flag:let1', '!flag:ending.take'], do: [['flag', 'ending.alone'], ['scene', 'end.alone'], ['wait', 2.5], ['exit', null]] },
  ],
};
