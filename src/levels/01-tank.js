import { drawMap, mark, zone, door, human, prop, lamp, deco, device } from './draw.js';
import { cast } from './cast.js';

// Deck 1, The Tank. Right along the main deck, down through the cold store, then up the sample hall.
//
//                                        exit <- landing <--------------- top of the sample hall (y 11)
//   tank hall (4-36) > night office (39-50) > washdown (52-78) > wet lab (80-106)         |
//        |  floor drain                          duct above it all          | booth hatch | (110-131)
//   bilge (18-46) ------------- cable crawl --------------- cold store (76-106) =cold door=> foot of the sample hall
//                                    | brine pumps (47-73): the valve that opens the cold door
const W = 137, H = 42;
const d = drawMap(W, H);

// Tank hall: a dark room built round one big glass box.
d.box(4, 8, 36, 26).box(27, 8, 36, 12, '#').box(4, 8, 7, 11, '#');
d.box(10, 10, 24, 12, '#').box(15, 8, 19, 10, '#').box(10, 24, 24, 26, '#');
d.walk(27, 36, 18).ladder(34, 18, 26);
// Night office with the kettle.
d.box(36, 22, 39, 26).box(39, 19, 50, 26).box(39, 19, 42, 20, '#');
// The vent over the washdown passage, with a dead fan casing to rest in.
d.box(45, 14, 47, 19, ',').box(45, 14, 80, 16, ',').box(51, 11, 58, 14, ',').box(59, 16, 61, 21, ',').box(71, 16, 73, 21, ',');
// Washdown passage: low, wet, tiled.
d.box(50, 23, 52, 26).box(52, 21, 78, 26).box(64, 21, 68, 22, '#').box(78, 23, 80, 26);
// Switch room above the vent: the lab's lights go through here.
d.box(62, 3, 79, 10).box(62, 3, 66, 5, '#').box(74, 3, 79, 4, '#').box(67, 10, 69, 14, ',').box(79, 7, 82, 10).box(56, 6, 62, 8, ',').box(56, 8, 58, 11, ',');
// Wet lab: two storeys, a sleeper above, a sound booth in the corner.
d.box(80, 13, 106, 26).box(80, 13, 84, 14, '#').box(98, 13, 106, 15, '#');
d.walk(84, 95, 19).ladder(86, 19, 26).box(95, 19, 106, 20, '#').box(103, 19, 105, 20);
d.box(106, 16, 110, 19);
// Hatch in the booth floor, a pocket to rest in, the cold store.
d.box(98, 26, 100, 29, ',').box(100, 27, 105, 28, ',');
d.box(76, 29, 106, 37).box(76, 29, 80, 31, '#').box(86, 29, 89, 32, '#').box(94, 36, 101, 37, '#').box(83, 33, 86, 37, '#').box(106, 32, 110, 37);
d.walk(98, 100, 26).walk(103, 105, 19).walk(6, 8, 26); // hatches people can walk over
// Under the deck: the way round behind everything.
d.box(6, 26, 8, 29).box(5, 29, 30, 36).box(18, 29, 30, 31, '#').box(12, 34, 17, 36, '#').box(30, 31, 76, 33, ',').box(38, 30, 45, 35, ',').box(55, 29, 60, 31, ',').box(68, 26, 69, 31, 'n');
// Brine pumps under the crawl: a gallery by the door, a deep floor, two hatches from the crawl.
d.box(47, 35, 73, 41).box(47, 35, 50, 37, '#').box(58, 35, 60, 36, '#').box(73, 34, 76, 37).walk(63, 73, 37).ladder(65, 37, 41).box(52, 33, 54, 35, ',').box(67, 33, 69, 35, ',').box(47, 39, 50, 41, '#');
// Sample hall: thirty-four high, shelves of jars, one way out at the top.
d.box(110, 5, 131, 37).box(110, 5, 112, 7, '#').box(124, 5, 131, 8, '#').box(110, 27, 112, 31, '#');
d.walk(116, 131, 32).ladder(129, 32, 37).walk(110, 125, 25).ladder(118, 25, 32).walk(116, 131, 18).ladder(123, 18, 25).walk(110, 131, 11).ladder(128, 11, 18).walk(110, 114, 19).ladder(112, 19, 25);
// A riser behind the hall wall, broken off half way, so that the middle of the hall has to be crossed; then over the ceiling and down on whoever holds the door.
d.box(132, 3, 134, 16, ',').box(131, 13, 132, 15, ',').box(132, 20, 134, 35, ',').box(131, 33, 132, 35, ',').box(131, 21, 132, 23, ',').box(115, 3, 134, 4, ',').box(115, 3, 117, 5, ',').box(100, 3, 115, 4, ',').box(100, 4, 102, 7, ',');
// The landing and the stair up.
d.box(98, 7, 110, 11).box(90, 2, 98, 11).box(90, 9, 93, 11, '#').box(95, 2, 98, 4, '#');

export default {
  id: 'tank', deck: 1, name: 'The Tank', theme: 'lab', floorMass: 3, startMass: 3, maxMass: 7, drill: 1.35, unlock: ['reach', 'hum'],
  ambient: [0.012, 0.022, 0.028], look: { dress: 0.8, haze: 0.8, wet: 0.9 },
  map: d.rows(),
  waters: [{ id: 'puddle', x0: 89, y0: 36, x1: 94, y1: 37, level: 36.5 }, { id: 'tank', x0: 11, y0: 12, x1: 23, y1: 24, level: 13 }, { id: 'bilge', x0: 5, y0: 29, x1: 30, y1: 36, level: 34.4 }],
  entities: [
    // ---- tank hall ----
    { type: 'spawn', x: 15, y: 17 },
    door('paneL', 'glass', 10, 12, 11, 24), door('paneR', 'glass', 23, 12, 24, 24),
    zone('crack', 20, 19, 23, 24), mark('mCrack', 22.5, 22),
    lamp('tankLamp', 'tube', 17, 12.4, { r: 7, color: [0.45, 0.95, 0.85] }),
    lamp('hallLamp', 'tube', 31, 12.3, { r: 9 }), lamp('deskScreen', 'screen', 29.5, 24.4),
    cast('jiayi', 25.4, 26, { face: -1, job: 'idle' }), mark('mKettle', 47, 25),
    prop('chair', 30.5, 26), prop('bucket', 26, 26), prop('monitor', 30.2, 18), prop('crate', 5.5, 26),
    door('drain', 'grate', 6, 26, 8, 27),
    deco('console', 28, 26, 4, 2), deco('whiteboard', 31.5, 16.5, 4, 2), deco('valves', 5, 20, 1, 3), deco('vpipes', 26, 16, 1, 8), deco('sign', 13, 9.6, 4, 1, { text: 'DO NOT TAP' }),
    deco('wires', 17, 14, 4, 2), deco('trolley', 33, 18), deco('rocks', 17, 24, 8, 1), deco('mop', 25, 26),
    // ---- night office ----
    lamp('doorLamp', 'cage', 37.5, 22.4, { r: 6 }), lamp('officeLamp', 'bulb', 44.5, 19.4, { r: 6 }),
    zone('zDoorway', 33, 20, 39, 26), zone('zOffice', 39, 19, 50, 26),
    prop('chair', 43.5, 26), prop('bottle', 48.4, 26), { type: 'memory', id: 'kettle', key: 'mem.kettle', x: 40.3, y: 25.3 },
    door('vent1', 'grate', 45, 18, 47, 19), door('officeDoor', 'slide', 50, 23, 51, 26, { locked: true }), mark('mVent1', 46, 17),
    deco('desk', 42.5, 26, 3, 1), deco('counter', 48, 26, 3, 1), deco('calendar', 41, 22.8), deco('corkboard', 44, 23, 2, 1), deco('clock', 47, 21.5), deco('boots', 40.5, 26),
    // ---- washdown ----
    { type: 'nest', id: 'nest1', x: 54.5, y: 12.5 }, zone('zDuct', 47, 14, 58, 16),
    lamp('washA', 'tube', 55, 21.3, { r: 7 }), lamp('washB', 'tube', 73.8, 21.3, { r: 7.5 }),
    cast('bastien', 65.5, 26, { face: 1 }), prop('bucket', 67, 26), prop('crate', 53.5, 26),
    door('vent2', 'grate', 59, 20, 61, 21), door('vent3', 'grate', 71, 20, 73, 21), door('washDoor', 'clear', 79, 23, 80, 26, { color: 'orange' }), zone('zWash', 52, 21, 78, 26), mark('mWash', 62, 24),
    deco('sink', 57, 26, 3, 1), deco('shower', 63, 26), deco('locker', 69.5, 26, 3, 2), deco('hose', 76.5, 24), deco('sign', 66, 23.6, 4, 1, { text: 'WASH HANDS' }), deco('stripes', 78, 26, 2, 1), deco('towel', 60, 24), deco('stain', 67, 25.6, 3, 1),
    // ---- switch room ----
    door('switchVent', 'grate', 67, 10, 69, 11), zone('zSwitch', 62, 3, 79, 10), lamp('switchLamp', 'bulb', 70, 3.4, { r: 6.5 }), lamp('switchScreen', 'screen', 63.6, 7.5),
    human('sparks', 'tech', 75.6, 10, { face: 1, job: 'work' }), device('breaker', 'labBreaker', 77.4, 8.4, 'lab lights', [['toggle', 'lab']]), door('switchDoor', 'slide', 79, 7, 80, 10, { locked: true }),
    prop('toolbox', 74.4, 10), prop('crate', 64.5, 10), prop('crate', 65.5, 10), deco('fusebox', 77.4, 7.4, 2, 2), deco('rack', 72, 10, 2, 3), deco('cables', 69, 5, 6, 1), deco('sign', 71, 6.6, 4, 1, { text: 'LIVE' }),
    // ---- wet lab ----
    door('vent4', 'grate', 79, 14, 80, 16), mark('mLab', 81.5, 15), zone('zLab', 80, 13, 95, 26),
    lamp('labA', 'tube', 90, 13.3, { r: 7, circuit: 'lab' }), lamp('labB', 'cage', 80.5, 19.5, { r: 6.5, circuit: 'lab' }), lamp('labC', 'tube', 92.6, 20.3, { r: 6.5, circuit: 'lab' }),
    cast('pilar', 92.5, 19, { face: 1 }), human('labGuard', 'guard', 90, 26, { job: 'patrol', patrol: ['lg1', 'lg2'], face: 1 }), mark('lg1', 82, 25.5), mark('lg2', 93, 25.5),
    prop('crate', 88.5, 26), prop('monitor', 84.6, 19), prop('toolbox', 85.4, 19), prop('chair', 90.6, 26), prop('crate', 87.4, 26), prop('extinguisher', 80.6, 26),
    door('boothGlass', 'glass', 95, 20, 96, 26), door('boothVent', 'grate', 103, 19, 105, 20), cast('oddny', 103.4, 26, { face: 1 }), zone('zBooth', 96, 20, 106, 26),
    lamp('boothLamp', 'bulb', 100, 20.4, { r: 4.5 }), lamp('tapeScreen', 'screen', 104.8, 24, { r: 4 }), { type: 'memory', id: 'tape', key: 'mem.tape', x: 105.2, y: 22 },
    door('boothHatch', 'grate', 98, 26, 100, 27), door('hallDoor', 'clear', 107, 16, 108, 19, { color: 'orange' }), mark('mHatch', 99, 27.5),
    deco('aquarium', 82.5, 26, 3, 2), deco('microscope', 88, 24.8), deco('desk', 91.5, 26, 3, 1), deco('shelf', 88.8, 19, 3, 2), deco('tank', 94, 26, 1, 3), deco('cot', 92.5, 19, 2, 1), deco('blanket', 92.5, 19),
    deco('rack', 101, 26, 2, 3), deco('desk', 104.6, 26, 2, 1), deco('sign', 97.5, 22, 2, 1, { text: 'QUIET' }), deco('chart', 98, 19), deco('cylinders', 101.5, 19, 2, 2),
    // ---- cold store ----
    { type: 'nest', id: 'nest2', x: 103, y: 27.5 }, zone('zCold', 76, 29, 106, 37),
    lamp('coldA', 'tube', 82, 29.3, { r: 7, color: [0.6, 0.85, 1] }), lamp('coldB', 'tube', 91.5, 29.3, { r: 7, color: [0.6, 0.85, 1] }), lamp('coldC', 'cage', 108, 32.4, { r: 5 }),
    human('coldTech', 'tech', 78.5, 37, { job: 'work', face: -1, pal: 'coldGuard' }), human('coldGuard', 'guard', 92, 37, { job: 'patrol', patrol: ['cg1', 'cg2'] }), mark('cg1', 87.5, 36.5), mark('cg2', 104.5, 36.5),
    prop('crate', 91, 37), prop('barrel', 81.5, 37), prop('crate', 98.6, 36), prop('fish', 88, 37), prop('barrel', 103.5, 37),
    deco('fridge', 77.5, 37, 2, 2), deco('shelf', 81.5, 37, 2, 3), deco('meat', 92, 31, 4, 2), deco('autopsy', 97, 36, 3, 1), deco('cylinders', 90.6, 37, 2, 2), deco('sign', 104, 31.8, 3, 1, { text: 'SAMPLES' }), deco('fan', 91.5, 32, 2, 2),
    // ---- under the deck ----
    { type: 'memory', id: 'report', key: 'mem.report', x: 14.5, y: 33.4 }, human('bilger', 'hand', 22.6, 36, { job: 'work', face: 1 }), lamp('bilgeWork', 'bulb', 23.5, 31.4, { r: 5.5 }), lamp('bilgeLamp', 'red', 9, 29.4, { r: 5 }), door('crawl', 'grate', 30, 31, 31, 33), door('crawlB', 'grate', 75, 31, 76, 33),
    prop('barrel', 24, 36), prop('crate', 27, 36), deco('pump', 21, 36, 2, 2), deco('pipes', 24, 32, 8, 1), deco('chain', 13, 32, 1, 3), deco('buckets', 15, 34), { type: 'egg', id: 'bilgeEgg', x: 41.5, y: 34 },
    // ---- brine pumps ----
    door('coldDoor', 'bulk', 106, 32, 107, 37), door('brineDoor', 'slide', 75, 34, 76, 37), door('brineVentA', 'grate', 52, 34, 54, 35), door('brineVentB', 'grate', 67, 34, 69, 35), zone('zBrine', 47, 35, 73, 41), mark('mBrine', 52, 39),
    device('valve', 'brineValve', 51.4, 38.6, 'COLD DOOR', [['open', 'coldDoor'], ['shake', 0.2]], { once: true }), lamp('brineA', 'cage', 56, 35.4, { r: 6.5 }), lamp('brineB', 'cage', 70.5, 35.4, { r: 5.5 }), lamp('brineRed', 'red', 48.5, 37.4, { r: 4 }),
    human('pumpman', 'hand', 54.4, 41, { job: 'work', face: -1, pal: 'brineGuard' }), human('brineGuard', 'guard', 62, 41, { job: 'patrol', patrol: ['bg1', 'bg2'], face: 1 }), mark('bg1', 56.5, 40.5), mark('bg2', 71, 40.5),
    prop('crate', 64, 37), prop('barrel', 71.4, 37), prop('crate', 59.4, 41), prop('toolbox', 53, 41), prop('fuel', 67.4, 41), deco('pump', 58, 41, 3, 2), deco('pump', 69.4, 41, 3, 2), deco('pipes', 62, 36.4, 8, 1), deco('vpipes', 61.4, 38.5, 1, 5), deco('gauges', 56.4, 38, 2, 1), deco('valves', 51.4, 38.4, 2, 1), deco('sign', 71.4, 36.4, 2, 1, { text: 'BRINE' }), deco('stain', 60, 40.6, 5, 1), deco('sign', 104.6, 34, 3, 1, { text: 'DOOR: PUMPS' }), deco('arrow', 78.4, 34.4),
    // ---- sample hall ----
    { type: 'nest', id: 'nest3', x: 108.3, y: 36 }, zone('zHall', 110, 26, 131, 37), mark('mHall', 113, 35), mark('mTop', 115, 9), zone('zStrand', 113, 3, 120, 5),
    lamp('hallA', 'flood', 111.5, 31.4, { aim: 0.9, r: 12 }), lamp('hallB', 'cage', 130.6, 27, { r: 6.5 }), lamp('hallC', 'cage', 110.4, 20.4, { r: 6 }), lamp('hallD', 'tube', 125.5, 11.6, { r: 6.5 }), lamp('hallE', 'bulb', 118.5, 5.4, { r: 7 }),
    human('packer', 'hand', 124, 32, { job: 'carry', patrol: ['pk1', 'pk2'], face: 1 }), mark('pk1', 119, 31.5), mark('pk2', 128, 31.5), human('hallGuard', 'guard', 114, 25, { job: 'patrol', patrol: ['hg1', 'hg2'] }), mark('hg1', 111.5, 24.5), mark('hg2', 124, 24.5),
    human('labeller', 'tech', 126.5, 18, { job: 'work', patrol: ['lb1', 'lb2'], face: 1 }), mark('lb1', 119, 17.5), mark('lb2', 126.5, 17.5), cast('yaw', 113.2, 11, { face: 1 }),
    device('alarm', 'hallAlarm', 117.4, 22.6, 'ALARM', []), prop('crate', 126, 32), prop('crate', 127.4, 32), prop('barrel', 119, 25), prop('crate', 121, 18), prop('monitor', 119, 11), prop('toolbox', 117.5, 32), prop('barrel', 114, 37), prop('crate', 124, 37), prop('crate', 125.2, 37),
    door('riserLow', 'grate', 131, 33, 132, 35), door('riserMid', 'grate', 131, 21, 132, 23), door('riserHigh', 'grate', 131, 13, 132, 15), door('riserTop', 'grate', 115, 4, 117, 5),
    device('lever', 'doorLever', 110.6, 9.4, 'door release', [['open', 'out']]), door('out', 'bulk', 108, 7, 109, 11),
    deco('shelf', 121, 32, 5, 3), deco('shelf', 113, 25, 3, 3), deco('shelf', 128, 18, 3, 3), deco('tank', 121.5, 37, 2, 4), deco('tank', 118.5, 37, 2, 4), deco('tank', 123, 25, 1, 3), deco('chain', 120, 11, 1, 6), deco('hook', 122, 9, 1, 4), deco('number', 113, 34.5, 2, 2, { text: '1' }),
    deco('map', 121, 9, 3, 2), deco('cables', 121, 16, 8, 1), deco('photos', 111.8, 9.4), deco('stripes', 111, 11, 3, 1),
    // ---- landing ----
    lamp('landing', 'sconce', 103, 7.4, { r: 6 }), { type: 'nest', id: 'nest4', x: 100, y: 10 }, zone('zLanding', 98, 7, 107, 11), { type: 'exit', id: 'up', to: 'quarters', x: 92.5, y: 2.6, w: 5, h: 1.2 }, mark('mOut', 94, 4), mark('mRelief', 95, 10.9), mark('mRelief2', 97, 10.9), mark('mDoor', 105, 10.9), mark('mMeet', 109.6, 10.9), door('landVent', 'grate', 100, 6, 102, 7), zone('zTop', 110, 7, 116, 11), mark('mLever', 110.6, 9.4),
    deco('lifering', 101.5, 9), deco('sign', 104.5, 8.6, 4, 1, { text: 'CREW ONLY' }), deco('vpipes', 91, 6, 1, 6), deco('locker', 105.5, 11, 2, 2), deco('boots', 102, 11),
  ],
  // They come down to see why the door is open. The way over their heads starts in the riser.
  spawns: {
    tea: { type: 'human', kind: 'hand', id: 'tea', at: 'mRelief2', face: 1 },
    relief1: { type: 'human', kind: 'guard', id: 'relief1', at: 'mRelief2', job: 'guard', face: 1 },
    relief2: { type: 'human', kind: 'guard', id: 'relief2', at: 'mRelief', job: 'guard', face: 1 },
  },
  start: [['scene', 'title.tank'], ['music', 'tank'], ['objective', 'obj.tank.out'], ['goal', 'mCrack'], ['wait', 1.5], ['say', 'tank.wake'], ['wait', 3], ['goto', 'jiayi', 'mKettle'], ['wait', 1], ['say', 'tank.move']],
  rules: [
    // The crack gives when you lean on it. If nobody finds it, it gives anyway.
    { when: 'zone:crack', do: [['shake', 0.25], ['say', 'tank.glass'], ['wait', 0.8], ['flag', 'cracked']] },
    { when: ['zone:crack', 'flag:cracked'], do: [['flag', 'freed']] },
    { when: ['time>=20', '!flag:cracked'], do: [['say', 'tank.glass'], ['shake', 0.2]] },
    { when: 'time>=50', do: [['flag', 'freed']] },
    { when: 'flag:freed', do: [['break', 'paneR'], ['water', 'tank', 24, 7], ['shake', 0.7], ['objective', 'obj.tank.eat'], ['goal', 'mKettle'], ['wait', 0.8], ['say', 'tank.free'], ['wait', 5], ['intercom', 'pa.tank.1']] },
    { when: ['zone:zDoorway', '!eaten:jiayi'], do: [['say', 'tank.lamp'], ['wait', 6], ['say', 'tank.grab']] },
    { when: ['zone:zOffice', '!eaten:jiayi'], do: [['say', 'tank.prey'], ['wait', 5], ['flag', 'hungry']] },
    { when: ['flag:hungry', '!eaten:jiayi'], do: [['say', 'tank.eat']] },
    { when: 'eaten:jiayi', do: [['wait', 1.2], ['say', 'tank.word'], ['objective', 'obj.tank.duct'], ['goal', 'mVent1'], ['wait', 5], ['say', 'tank.grate']] },
    { when: 'open:vent1', do: [['goal', 'mWash']] },
    { when: 'zone:zDuct', do: [['say', 'tank.duct'], ['wait', 5], ['intercom', 'pa.tank.2']] },
    { when: ['zone:zWash', 'eaten:bastien'], do: [['goal', 'mLab'], ['wait', 1], ['say', 'tank.hum']] },
    { when: ['zone:zLab', '!dead:pilar'], do: [['say', 'tank.sleeper']] },
    { when: 'zone:zLab', do: [['goal', 'mHatch'], ['wait', 6], ['say', 'tank.dark']] },
    { when: 'zone:zBooth', do: [['say', 'tank.listen'], ['wait', 6], ['intercom', 'pa.tank.3']] },
    { when: ['zone:zCold', '!open:coldDoor'], do: [['goal', 'mBrine']] },
    { when: 'open:coldDoor', do: [['goal', 'mHall']] },
    { when: 'zone:zCold', do: [['wait', 3], ['intercom', 'pa.tank.4']] },
    { when: 'zone:zHall', do: [['objective', 'obj.tank.door'], ['goal', 'mLever'], ['say', 'tank.guard'], ['music', 'fight']] },
    { when: 'zone:zTop', do: [['checkpoint']] },
    // The first thread: over the guard on the door, where he cannot see it coming.
    { when: 'zone:zStrand', do: [['give', 'thread'], ['if', '!dead:yaw', [['say', 'quarters.thread'], ['objective', 'obj.quarters.thread'], ['flag', 'story.thread']]]] },
    { when: 'held:yaw', do: [['flag', 'story.worn'], ['objective', 'obj.tank.door'], ['goal', 'mLever'], ['wait', 0.8], ['say', 'quarters.wear']] },
    { when: 'dead:yaw', do: [['objective', 'obj.tank.door']] },
    // Opened by a friend: somebody comes up with the tea and wants to talk. The guards only come after that.
    { when: ['open:out', 'held:yaw'], do: [['flag', 'met'], ['alarm', false], ['goal', 'mOut'], ['die', 'hallE'], ['spawn', 'tea'], ['wait', 0.2], ['goto', 'tea', 'mMeet'], ['wait', 24], ['flag', 'relief']] },
    { when: ['flag:met', '!held:yaw'], do: [['wait', 2], ['flag', 'relief']] },
    { when: ['open:out', '!flag:met'], do: [['goal', 'mOut'], ['die', 'hallE'], ['flag', 'relief']] },
    { when: 'flag:relief', do: [['intercom', 'pa.tank.5'], ['alarm', true], ['spawn', 'relief1'], ['wait', 0.2], ['goto', 'relief1', 'mDoor'], ['wait', 5], ['spawn', 'relief2'], ['wait', 0.2], ['goto', 'relief2', 'mDoor']] },
    { when: ['zone:zLanding', 'dead:relief1', 'dead:relief2'], do: [['alarm', false], ['music', 'breath'], ['wait', 1], ['say', 'tank.leave']] },
  ],
};
