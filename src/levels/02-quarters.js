import { drawMap, mark, zone, door, human, prop, lamp, deco, device } from './draw.js';
import { cast } from './cast.js';

// Deck 2, Crew Quarters. Up from the laundry, along the corridor, through the party, up again to the officers, down to the engine hatch.
//
//   top    bunks (6-30)   Marisol's cabin (34-48)                              officers' mess (100-134) > trunk (138-142)
//   main   crew corridor (8-60) ------- orange > MESS (64-94) > galley (96-114) ^ ladder                    |
//   low    laundry (6-24) > linen (28-42) > passage (44-60) > sick bay (64-86) > pantry (90-112)   guard post (116-136) > exit
//
// The body goes by the vents over the corridor; people go by the doors. The low rooms are a way round the party.
const W = 146, H = 44;
const d = drawMap(W, H);

// Laundry, with the shaft you came up.
d.box(2, 33, 5, 40, ',').box(6, 27, 24, 36).box(5, 33, 6, 35, ',').box(6, 27, 10, 29, '#').box(19, 34, 24, 36, '#');
// Vent over the linen store, a shutter in it, and a pipe round the shutter.
d.box(24, 28, 47, 30, ',').box(33, 30, 35, 32, ',').box(28, 32, 42, 36).box(42, 33, 44, 36).box(45, 30, 47, 32, ',');
d.box(39, 26, 40, 28, 'n').box(39, 26, 46, 27, 'n').box(45, 26, 46, 28, 'n');
// Passage and ladder up to the crew corridor.
d.box(44, 32, 60, 36).box(48, 31, 54, 32).ladder(57, 24, 36);
// Crew corridor and the vent that runs over it.
d.box(8, 20, 60, 24).box(24, 19, 34, 20).box(14, 15, 63, 17, ',').box(19, 17, 21, 20, ',').box(41, 17, 43, 20, ',').box(50, 13, 56, 15, ',');
// Bunks and a cabin above.
d.box(6, 6, 30, 13).box(6, 6, 12, 8, '#').box(20, 6, 22, 9, '#').ladder(10, 13, 24).box(24, 13, 26, 15, ',').box(34, 7, 48, 13).box(34, 7, 38, 9, '#').box(39, 13, 41, 15, ',');
d.walk(24, 26, 13).walk(39, 41, 13);
// The mess: high, with beams.
d.box(60, 21, 64, 24).box(63, 15, 64, 17, ',').box(64, 14, 94, 24).box(70, 17, 72, 18, '#').box(78, 17, 80, 18, '#').box(86, 17, 88, 18, '#').box(64, 14, 68, 15, '#').box(90, 14, 94, 15, '#');
// Galley, its hood, the lift for plates.
d.box(94, 21, 96, 24).box(96, 18, 114, 24).box(94, 15, 105, 17, ',').box(97, 17, 99, 18, ',').box(104, 18, 109, 19, '#').box(106, 24, 108, 28, ',').walk(106, 108, 24);
d.box(100, 15, 101, 17, ',');
// Low rooms on the way round: sick bay and pantry.
d.box(60, 33, 64, 36).box(64, 28, 86, 36).box(64, 28, 70, 30, '#').box(78, 28, 79, 32, '#').box(86, 33, 90, 36).box(90, 28, 112, 36).box(96, 28, 99, 32, '#').box(103, 35, 105, 36, '#');
d.box(74, 24, 76, 27, ',').box(74, 25, 82, 27, ',').box(80, 27, 82, 28, ',').walk(74, 76, 24).box(82, 25, 94, 27, ',').box(92, 27, 94, 28, ',').box(58, 30, 64, 31, ',');
// Officers' mess, a serving nook at one end, the officers' door at the other.
d.box(100, 5, 134, 13).box(100, 5, 108, 7, '#').box(108, 5, 109, 9, '#').box(126, 5, 134, 7, '#').box(101, 13, 103, 15, ',').walk(101, 103, 13).ladder(112, 13, 24);
d.box(109, 2, 128, 4, ',').box(110, 4, 112, 5, ',').box(104, 2, 109, 4, ',').box(104, 4, 106, 7, ',');
d.box(134, 10, 138, 13);
// The trunk down, the vent over the guard post, the post and its hatch.
d.box(138, 5, 143, 36).walk(138, 143, 13).ladder(141, 13, 36).box(138, 17, 140, 19, '#');
d.box(118, 24, 138, 26, ',').box(122, 26, 124, 28, ',').box(131, 26, 133, 28, ',').box(116, 28, 136, 36).box(136, 33, 138, 36).box(125, 35, 126, 36, '#').walk(128, 134, 32).ladder(128, 32, 36).box(116, 28, 119, 30, '#');
d.walk(118, 121, 36).box(118, 37, 121, 43);

// The birthday. Five seconds in which nobody sees anything, if nobody has been frightened before.
const LIT = [['flag', 'blackout', false], ['on', 'mess'], ['on', 'cakeLight'], ['on', 'guestC'], ['flag', 'party', false]];
const DARK = [['muster', 'zMess'], ['flag', 'blackout'], ['off', 'guestC'], ['die', 'cakeLight'], ['wait', 2.2], ['bark', 'dragan', 'party.dark'], ['wait', 2.8], ...LIT, ['wait', 0.4], ['rollcall', [['bark', 'nilo', 'party.light']]]];
const SONG = [['bark', 'marisol', 'party.song'], ['wait', 2.8], ['bark', 'dragan', 'party.song2'], ['wait', 2.8], ['bark', 'nilo', 'party.wish'], ['wait', 1.6], ['if', ['calm:zMess', '!dead:nilo'], DARK, LIT]];
const PARTY = [['flag', 'party'], ['bark', 'dragan', 'party.call'], ['goto', 'guestA', 'mCakeA'], ['goto', 'guestB', 'mCakeB'], ['goto', 'marisol', 'mCakeM'], ['wait', 1.4], ['die', 'mess'], ['wait', 2.4], ['if', ['calm:zMess', '!dead:nilo'], SONG, LIT]];

export default {
  id: 'quarters', deck: 2, name: 'Crew Quarters', theme: 'quarters', floorMass: 4, startMass: 4, maxMass: 8, drill: 0.85, unlock: ['reach', 'hum', 'thread'],
  ambient: [0.022, 0.018, 0.02], look: { dress: 0.9, haze: 0.6 },
  map: d.rows(), legend: {},
  entities: [
    // ---- laundry ----
    { type: 'spawn', x: 3.5, y: 39 }, door('laundryVent', 'grate', 5, 33, 6, 35), { type: 'nest', id: 'nest1', x: 8.5, y: 30.3 }, zone('zLaundry', 6, 27, 24, 36),
    lamp('laundryLamp', 'bulb', 14.5, 27.4, { r: 7.5 }), device('radio', 'laundryRadio', 21.5, 33.4, 'radio', []), mark('mLinen', 34, 29),
    prop('bucket', 11.5, 36), prop('bag', 16.5, 36), prop('bag', 17.4, 36), prop('chair', 13, 36), prop('bottle', 20.4, 34),
    deco('laundry', 14, 31, 8, 2), deco('washer', 8.5, 36, 4, 2), deco('washer', 21.5, 34, 2, 1), deco('sign', 14, 33, 4, 1, { text: 'SORT IT YOURSELF' }), deco('radio', 21.5, 34), deco('laundry', 21, 31, 4, 2), deco('stain', 10, 35.6, 3, 1),
    // ---- linen ----
    door('linenIn', 'grate', 24, 28, 25, 30), door('linenVent', 'grate', 33, 31, 35, 32), zone('zAbove', 32, 28, 37, 32), door('shutter', 'bulk', 42, 28, 43, 30), door('passageVent', 'grate', 45, 31, 47, 32), mark('mPipe', 39.5, 27.5),
    lamp('linenLamp', 'bulb', 39, 32.3, { r: 6 }), human('linen', 'hand', 38, 36, { job: 'work', face: 1 }), door('whiteDoor', 'slide', 42, 33, 43, 36),
    deco('shelf', 30, 36, 3, 3), deco('shelf', 40, 36, 2, 3), deco('table', 37, 36, 3, 1), deco('towel', 33, 34.4, 2, 1), deco('laundry', 35, 33, 4, 1), prop('bag', 32.4, 36), prop('crate', 36.4, 36),
    // ---- passage ----
    lamp('passageLamp', 'sconce', 51, 31.4, { r: 6.5 }), device('panel', 'shutterPanel', 54, 34.4, 'vent shutter', [['open', 'shutter']]), zone('zPassage', 44, 31, 60, 36), mark('mPanel', 54, 35.5), mark('mComes', 57.5, 35.5), mark('mLinenFloor', 37.5, 35.5),
    { type: 'nest', id: 'nest2', x: 49, y: 34.6 }, prop('extinguisher', 46.4, 36), deco('locker', 52, 36, 2, 2), deco('corkboard', 50, 33.8, 2, 1), deco('arrow', 55.6, 33), deco('fusebox', 54, 33), deco('boots', 47.4, 36), deco('sign', 59, 33.8, 2, 1, { text: 'SICK BAY' }),
    // ---- crew corridor ----
    zone('zCorridor', 8, 19, 60, 24), lamp('corrA', 'sconce', 15, 20.4, { r: 6 }), lamp('corrB', 'sconce', 29, 19.4, { r: 6.5 }), lamp('corrC', 'sconce', 47, 20.4, { r: 6 }), lamp('corrD', 'sconce', 58.6, 20.4, { r: 5 }),
    cast('hollis', 38, 24, { patrol: ['h1', 'h2'] }), human('corr2', 'guard', 14, 24, { job: 'guard', face: 1, pal: 'hollis' }), mark('h1', 19.5, 23.5), mark('h2', 46, 23.5), cast('farida', 52, 24, { job: 'patrol', patrol: ['f1', 'f2', 'f3'], face: -1 }), mark('f1', 30, 23.5), mark('f2', 55, 23.5), mark('f3', 50, 35.5),
    door('corrVentA', 'grate', 19, 19, 21, 20), door('corrVentB', 'grate', 41, 19, 43, 20), { type: 'nest', id: 'nest3', x: 53, y: 14.2 }, zone('zVents', 14, 13, 62, 17),
    device('alarm', 'corrAlarm', 24.6, 22, 'ALARM', []), deco('locker', 27.6, 24, 3, 2), deco('photos', 33, 22, 2, 1), deco('lifering', 37, 22), deco('hose', 23, 22), deco('sign', 12.4, 21.4, 3, 1, { text: 'BUNKS' }), deco('clock', 44, 21.6), deco('poster', 49.5, 22), deco('boots', 36, 24), deco('sign', 58, 22.6, 3, 1, { text: 'MESS' }), prop('crate', 9.2, 24), prop('bag', 31, 24), prop('bottle', 34.4, 24),
    // ---- bunks ----
    door('bunkVent', 'grate', 24, 13, 26, 14), zone('zBunks', 6, 6, 30, 13), lamp('nightLamp', 'red', 16, 6.4, { r: 6 }), cast('ewan', 21, 13, { face: 1 }), human('sleeper1', 'hand', 15, 13, { job: 'sleep' }), human('sleeper2', 'hand', 28, 13, { job: 'sleep', face: -1, pal: 'ewan' }), { type: 'memory', id: 'sock', key: 'mem.sock', x: 19.2, y: 12.2 },
    deco('bunk', 14, 13, 3, 4), deco('bunk', 20.5, 13, 3, 3), deco('bunk', 28, 13, 3, 4), deco('locker', 17.4, 13, 2, 2), deco('photos', 23.6, 10), deco('poster', 17.4, 9.6), deco('hammock', 25, 9, 3, 2), prop('chair', 18.4, 13), prop('toolbox', 12, 13),
    // ---- cabin ----
    door('cabinVent', 'grate', 39, 13, 41, 14), zone('zCabin', 34, 7, 48, 13), lamp('cabinLamp', 'bulb', 43, 7.4, { r: 5.5 }), { type: 'memory', id: 'letter', key: 'mem.letter', x: 45.4, y: 11.6 }, deco('desk', 45, 13, 3, 1), deco('cot', 36.5, 13, 2, 1), deco('mirror', 42, 10), deco('photos', 46, 9.6), deco('plant', 47.4, 13), prop('chair', 43.4, 13), prop('bag', 35.4, 13),
    // ---- mess ----
    door('messDoor', 'clear', 61, 21, 62, 24, { color: 'orange' }), door('messVent', 'grate', 63, 15, 64, 17), zone('zRafters', 64, 14, 94, 18), zone('zMess', 64, 18, 94, 24), mark('mMess', 66, 16), mark('mCakeA', 75.6, 23.5), mark('mCakeB', 84.6, 23.5), mark('mCakeM', 82.6, 23.5),
    device('panel', 'messLights', 66, 22.4, 'lights', [['toggle', 'mess']]), lamp('messA', 'bulb', 71, 18.4, { r: 8, circuit: 'mess' }), lamp('messB', 'bulb', 79, 18.4, { r: 8, circuit: 'mess' }), lamp('messC', 'bulb', 87, 18.4, { r: 8, circuit: 'mess' }), lamp('cakeLight', 'candle', 79, 22.4, { r: 5 }),
    cast('nilo', 77.4, 24, { face: 1 }), cast('dragan', 80.8, 24, { face: -1, job: 'idle' }), cast('marisol', 83, 24, { face: -1, job: 'idle' }), human('guestA', 'hand', 73, 24, { face: 1 }), human('guestB', 'hand', 87, 24, { face: -1, job: 'sit' }), human('guestC', 'guard', 91.4, 24, { face: -1, job: 'guard' }), device('alarm', 'messAlarm', 92.6, 21.8, 'ALARM', []), { type: 'memory', id: 'candles', key: 'mem.candles', x: 79, y: 20.6 },
    deco('table', 79, 24, 4, 1), deco('cake', 79, 23), deco('bunting', 75, 18, 6, 1), deco('bunting', 83, 18, 6, 1), deco('banner', 75, 20.6, 5, 1, { text: 'NILO 19' }), deco('table', 70, 24, 4, 1), deco('bench', 88, 24, 4, 1), deco('photos', 67.4, 21, 2, 1), deco('map', 91.5, 20.6, 3, 2), deco('window', 87.6, 21.4, 2, 1), deco('bottles', 70.4, 23), deco('dartboard', 85, 21),
    prop('chair', 74.6, 24), prop('chair', 84.6, 24), prop('pot', 71, 24), prop('bottle', 86, 24), prop('bottle', 72, 24), prop('tray', 90, 24), prop('chair', 90.8, 24),
    // ---- galley ----
    door('galleyDoor', 'slide', 95, 21, 96, 24), door('hoodVent', 'grate', 94, 15, 95, 17), door('hood', 'grate', 97, 17, 99, 18), zone('zGalley', 96, 18, 114, 24), zone('zHood', 95, 15, 100, 17), mark('mHood', 98, 16), { type: 'nest', id: 'nest6', x: 96, y: 16 }, door('damper', 'bulk', 100, 15, 101, 17), device('lever', 'damperLever', 112.6, 21.4, 'fire damper', [['open', 'damper']]), mark('mDamper', 111.5, 22), lamp('galleyLamp', 'tube', 110.5, 18.3, { r: 7 }), lamp('stoveGlow', 'candle', 102, 22.6, { r: 3.4 }),
    human('steward', 'hand', 100.4, 24, { job: 'work', face: 1 }), human('potwash', 'cook', 113, 24, { job: 'work', face: 1 }), door('plateLift', 'grate', 106, 24, 108, 25),
    deco('stove', 102, 24, 3, 1), deco('counter', 105, 24, 2, 1), deco('sink', 110.6, 24, 3, 1), deco('meat', 105.6, 20.6, 3, 1.6), deco('sign', 98.4, 21, 2, 1, { text: 'HANDS' }), deco('shelf', 98.4, 24, 2, 2), prop('pot', 100, 24), prop('pot', 104, 24), prop('tray', 108.8, 24), prop('crate', 109.6, 24),
    // ---- sick bay and pantry ----
    door('sickDoor', 'clear', 61, 33, 62, 36, { color: 'orange' }), door('sickVent', 'grate', 80, 27, 82, 28), door('sickIn', 'grate', 63, 30, 64, 31), door('pantryVent', 'grate', 92, 27, 94, 28), door('messFloor', 'grate', 74, 24, 76, 25), lamp('sickLamp', 'tube', 74, 28.3, { r: 7 }), lamp('sickScreen', 'screen', 84.6, 33.6), human('patient', 'hand', 71.6, 36, { job: 'sleep' }), zone('zSick', 64, 28, 86, 36),
    deco('cot', 71.6, 36, 3, 1), deco('cot', 75.6, 36, 2, 1), deco('cross', 68, 33), deco('cabinet', 66, 36, 2, 2), deco('trolley', 73.8, 36), deco('sink', 81.5, 36, 2, 1), deco('desk', 84.4, 36, 2, 1), deco('whiteboard', 82, 32, 3, 2), prop('chair', 83, 36), prop('bottle', 66.4, 36),
    door('pantryDoor', 'slide', 87, 33, 88, 36), lamp('pantryLamp', 'cage', 101, 28.4, { r: 6 }), door('pantryLift', 'grate', 106, 27, 108, 28), { type: 'egg', id: 'pantryEgg', x: 111, y: 35 },
    deco('sacks', 92, 36, 3, 2), deco('shelf', 94.6, 36, 2, 4), deco('fridge', 101, 36, 2, 2), deco('barrels', 110, 36, 3, 2), deco('meat', 107, 29.8, 3, 1.8), deco('crates', 97.5, 36, 3, 2), prop('crate', 93.4, 36), prop('barrel', 102, 36), prop('crate', 109, 36),
    // ---- officers' mess ----
    door('nookVent', 'grate', 101, 13, 103, 14), { type: 'nest', id: 'nest4', x: 106.6, y: 3 }, door('nookTop', 'grate', 104, 6, 106, 7), door('tableVent', 'grate', 110, 4, 112, 5), zone('zNook', 100, 7, 108, 13), zone('zOfficers', 109, 5, 134, 13), mark('mNook', 104, 11),
    lamp('chandelier', 'bulb', 119, 5.2, { r: 9.5 }), lamp('radioScreen', 'screen', 131, 11), lamp('doorSconce', 'sconce', 133.4, 9, { r: 5 }),
    human('mate', 'officer', 115.4, 13, { job: 'sit', face: 1, pal: 'escort' }), human('escort', 'guard', 124, 13, { job: 'patrol', patrol: ['e1', 'e2'], face: -1 }), human('escort2', 'guard', 110.6, 13, { job: 'guard', face: 1, pal: 'escort' }), mark('e1', 118, 12.5), mark('e2', 126.5, 12.5), human('sparky', 'tech', 130, 13, { job: 'work', face: 1 }),
    device('radio', 'shipRadio', 131.4, 11.6, 'radio', []), door('navyDoor', 'clear', 135, 10, 136, 13, { color: 'navy' }), device('breaker', 'doorBreaker', 133.4, 11.6, 'door power', [['open', 'navyDoor']]), mark('mNavy', 135.5, 12),
    deco('table', 117.5, 13, 5, 1), deco('bookshelf', 111, 13, 2, 3), deco('chart', 122, 13, 2, 1), deco('radio', 131, 13, 2, 2), deco('photos', 116, 8.4, 3, 1), deco('flag', 127.6, 9), deco('counter', 105.4, 13, 3, 1), deco('bottles', 105.4, 12), deco('clock', 121, 8), deco('window', 124.6, 9.4, 2, 1), deco('sign', 133.4, 9.8, 2, 1, { text: 'OFFICERS' }),
    prop('chair', 114.4, 13), prop('chair', 120.6, 13), prop('bottle', 119.6, 13), prop('tray', 107, 13), prop('crate', 100.8, 13),
    // ---- trunk ----
    human('trunkG', 'guard', 142.2, 13, { job: 'guard', face: -1 }), lamp('trunkLamp', 'cage', 142.5, 6.4, { r: 6 }), lamp('trunkLow', 'red', 142.5, 28, { r: 6 }), { type: 'nest', id: 'nest5', x: 139.4, y: 22 }, zone('zTrunk', 138, 14, 143, 36), deco('vpipes', 142.4, 22, 1, 8), deco('cables', 140, 16, 3, 1), deco('number', 140, 32, 2, 2, { text: '3' }),
    // ---- guard post ----
    door('postVentHigh', 'grate', 137, 24, 138, 26), door('postVentA', 'grate', 122, 27, 124, 28), door('postVentB', 'grate', 131, 27, 133, 28), door('postDoor', 'slide', 136, 33, 137, 36), zone('zPost', 116, 28, 136, 36),
    lamp('postFlood', 'flood', 119.4, 28.6, { aim: 0.72, r: 14 }), lamp('postLamp', 'cage', 134.4, 28.4, { r: 6 }), human('postA', 'guard', 122.6, 36, { job: 'guard', face: 1 }), human('postB', 'guard', 131, 32, { job: 'guard', face: 1 }), human('postC', 'guard', 134, 36, { job: 'patrol', patrol: ['pc1', 'pc2'], face: -1 }), mark('pc1', 127.4, 35.5), mark('pc2', 134.6, 35.5),
    device('lever', 'hatchLever', 117, 34.4, 'hatch', [['open', 'hatch']]), door('hatch', 'bulk', 118, 36, 121, 37), mark('mHatch', 119.5, 39), { type: 'exit', id: 'down', to: 'engine', x: 119.5, y: 42, w: 3, h: 1.6 },
    deco('sacks', 125.5, 35, 1, 1), deco('desk', 131, 32, 2, 1), deco('locker', 134.6, 36, 2, 2), deco('stripes', 119.5, 36, 3, 1), deco('sign', 118, 32.6, 4, 1, { text: 'ENGINE ROOM' }), deco('axe', 124, 33), deco('table', 130, 36, 2, 1), prop('crate', 126.8, 36), prop('chair', 130.6, 36), prop('fuel', 133, 36), prop('crate', 121.8, 36),
  ],
  start: [['scene', 'title.quarters'], ['music', 'quarters'], ['objective', 'obj.quarters.in'], ['goal', 'mLinen'], ['wait', 1.5], ['say', 'quarters.arrive']],
  spawns: {
    relief: { type: 'human', kind: 'hand', id: 'relief', at: 'mComes', face: -1 },
    relief2: { type: 'human', kind: 'tech', id: 'relief2', at: 'mComes', face: -1 },
  },
  rules: [
    { when: 'zone:zLaundry', do: [['say', 'quarters.warm'], ['wait', 6], ['intercom', 'pa.quarters.1']] },
    { when: 'zone:zAbove', do: [['if', '!flag:story.thread', [['say', 'quarters.thread']]], ['objective', 'obj.quarters.thread']] },
    { when: 'held:linen', do: [['goal', 'mPanel'], ['wait', 0.8], ['if', '!flag:story.worn', [['say', 'quarters.wear']]], ['wait', 4], ['say', 'quarters.door']] },
    // Nobody left to wear? Somebody comes to see where the clean sheets are.
    { when: ['dead:linen', '!used:shutterPanel'], do: [['wait', 7], ['spawn', 'relief'], ['goto', 'relief', 'mLinenFloor']] },
    { when: ['dead:relief', '!used:shutterPanel'], do: [['say', 'self.small'], ['goal', 'mPipe'], ['wait', 12], ['spawn', 'relief2'], ['goto', 'relief2', 'mLinenFloor']] },
    { when: 'used:shutterPanel', do: [['say', 'quarters.letgo'], ['objective', 'obj.quarters.card'], ['goal', 'nest2']] },
    { when: 'zone:zPassage', do: [['goal', 'nest3'], ['wait', 2], ['say', 'quarters.body']] },
    { when: 'zone:zCorridor', do: [['say', 'quarters.medic'], ['wait', 8], ['say', 'quarters.card']] },
    { when: 'zone:zVents', do: [['goal', 'mMess'], ['wait', 4], ['intercom', 'pa.quarters.2']] },
    { when: 'zone:zBunks', do: [['say', 'quarters.sleepers']] },
    // Her letter: in the cabin where it was hung up to dry, or in the head of whoever wrote it.
    { when: 'zone:zCabin', do: [['wait', 1], ['flag', 'letter']] }, { when: 'held:marisol', do: [['wait', 3], ['flag', 'letter']] }, { when: 'flag:letter', do: [['say', 'quarters.letter']] },
    { when: 'zone:zRafters', do: [['say', 'quarters.cake'], ['goal', 'mHood'], ['music', 'party']] },
    { when: 'zone:zRafters', do: [['flag', 'guest']] }, { when: 'zonehost:zMess', do: [['flag', 'guest']] },
    { when: ['flag:guest', 'calm:zMess', '!dead:nilo', '!dead:dragan'], do: [['wait', 1.5], ['if', ['calm:zMess', '!dead:nilo'], PARTY]] },
    { when: ['zone:zHood', '!open:damper'], do: [['goal', 'mDamper']] },
    { when: 'open:damper', do: [['objective', 'obj.quarters.down'], ['goal', 'mNook']] },
    { when: 'zonehost:zMess', do: [['say', 'quarters.cake'], ['goal', 'mHood']] },
    { when: 'zone:zGalley', do: [['wait', 5], ['intercom', 'pa.quarters.3']] },
    { when: 'zone:zNook', do: [['objective', 'obj.quarters.down'], ['goal', 'mNavy'], ['say', 'quarters.call']] },
    { when: 'zone:zTrunk', do: [['goal', 'mHatch'], ['intercom', 'pa.quarters.4'], ['music', 'breath']] },
    { when: 'zone:zPost', do: [['music', 'fight']] },
    { when: 'open:hatch', do: [['intercom', 'pa.quarters.5'], ['wait', 1], ['say', 'quarters.leave']] },
  ],
};
