import { turned } from './cues.js';

// Carys walks under the hoist: the anchor needs a second to come down, and she keeps walking.
const under = (sim) => { const h = sim.byId('carys'); return !h.alive || Math.abs(h.x + h.vx * 1.05 - 40) < 0.4; };
// Hanneke calls the bridge, the captain turns the ship.
const top = [['thread', 'hanneke'], ['use', 'knock'], ['wait', 'open:red', 5], ['release'], ['goto', 24, 20], ['goto', 34, 13], ['wait', 1], ['thread', 'captain'], ['wait', 2], ['use', 'wheel'], ['release'], ['wait', 'open:lift', 15], ['pick', 'mem.coat'], ['goto', 'out']];
// To the radio room: the steward and the mate open the cabins, the mate walks through the chart room.
const linen = [['release'], ['grab', 'h1'], ['goto', 30, 87], ['grab', 'g1'], ['goto', 'n2']]; // lost one of them on the way: by force
const cabins = [
  ['goto', 'n1'], ['maybe', ['wait', (sim) => sim.byId('steward').x < 15.5, 60], ['thread', 'steward'], ['hostGoto', 17, 98], ['cycle'], ['goto', 24, 95],
    ['cycle'], ['hostGoto', 30, 98], ['cycle'], ['goto', 36, 95], ['cycle'], ['release'], ['thread', 'mate3'], ['hostGoto', 44, 98], ['cycle'], ['goto', 48, 95]],
  ['when', (sim) => sim.creature.y > 89 && sim.creature.x < 45, ...linen], ['goto', 'n2'],
  ['maybe', ['cycle'], ['hostGoto', 50, 83], ['cycle']], ['when', '!broken:g2', ['grab', 'g2']], ['goto', 31, 75], ['maybe', ['cycle'], ['hostGoto', 18, 83], ['cycle']],
  ['grab', 'g4'],
];
// Up the tower with other people's hands: the steward and the mate open the cabins, the mate uses the ship's address to
// empty the barricade, the winchman drops the hoist, the captain turns the wheel.
export const walkthrough = [
  ...cabins,
  // The body stays in the ceiling of the chart room, out of everybody's sight, while the mate goes up to the microphone.
  ['goto', 24, 75], ['maybe', ['cycle'], ['hostGoto', 15, 70], ['use', 'mic'], ['wait', 9]], ['when', (sim) => sim.control.mode !== 'body', ['cycle']],
  ['surge', 'win1'], ['goto', 7, 69], ['goto', 'n5'], ['surge', 'win2'], ['maybe', ['eat', 'barback']], ['maybe', ['eat', 'barb']], ['maybe', ['eat', 'cosmin']], ['grab', 'h2'], ['when', '!broken:h2', ['goto', 'n5'], ['goto', 14, 55], ['grab', 'h2']], ['goto', 'n6'],
  ['grab', 'g11'], ['goto', 57, 33], ['grab', 'g8'], ['eat', 'flyg'], ['goto', 57, 33], ['goto', 24, 33], ['grab', 'g7'], ['maybe', ['eat', 'winchg']], ['goto', 23, 33], ['thread', 'winchman'], ['hostGoto', 'hoist'], ['maybe', ['wait', under, 40], ['use', 'hoist'], ['wait', 1.5]], ['release'],
  ['when', (sim) => !sim.byId('carys').open, ['hose', 'carys']], ['thread', 'carys'], ['wait', 'open:trunk', 20], ['release'], ['wait', 1.5], ['maybe', ['eat', 'last1']], ['maybe', ['eat', 'last2']], ['goto', 'n7'], ...top,
];
// The same tower with teeth: linen passage, ceiling duct, the storm outside, the back of the barricade, the hose.
export const alternative = [
  ['goto', 'n1'], ['grab', 'h1'], ['goto', 30, 87], ['eat', 'laundry'], ['grab', 'g1'], ['goto', 'n2'], ['goto', 56, 96], ['grab', 'store'], ['pick', 'mem.ring'], ['goto', 'n2'],
  ['grab', 'g2'], ['goto', 36, 75], ['grab', 'g3'], ['eat', 'clerk'], ['goto', 30, 75], ['grab', 'g4'], ['goto', 14, 75], ['goto', 'n3'],
  ['surge', 'win1'], ['goto', 7, 69], ['eat', 'lookout'], ['goto', 'n5'], ['surge', 'win2'], ['maybe', ['eat', 'barback']], ['maybe', ['eat', 'barb']], ['maybe', ['eat', 'cosmin']], ['grab', 'h2'], ['when', '!broken:h2', ['goto', 'n5'], ['goto', 14, 55], ['grab', 'h2']], ['goto', 'n6'],
  ['grab', 'g11'], ['goto', 57, 33], ['grab', 'g8'], ['eat', 'flyg'], ['hose', 'carys'], ['eat', 'carys'], ['wait', 'open:trunk', 20], ['wait', 1.5], ['maybe', ['eat', 'last1']], ['maybe', ['eat', 'last2']], ['goto', 'n7'],
  ['grab', 'g10'], ['pick', 'mem.coat'], ['goto', 24, 20], ['goto', 43, 13], ['eat', 'captain'], ['eat', 'nazim'], ['use', 'wheel2'], ['wait', 'open:lift', 15], ['goto', 'out'],
];
// Two people on the two keys, then the stair, the breaker and the ceiling over the barricade.
export const chorus = [
  ...cabins,
  ['goto', 24, 75], ['maybe', ['cycle'], ['hostGoto', 15, 70], ['cycle'], ['goto', 'n3'], ['cycle'], ['hostGoto', 21, 70], ['cycle'], ['goto', 19, 63], ['grab', 'g12'], ['grab', 'l13'], ['goto', 23, 63], ['ambush', 'radiog', turned('radiog', 1, 30, 46), 15], ['thread', 'win'], ['hostGoto', 23, 64], ['cycle'], ['when', (sim) => sim.control.mode === 'body', ['cycle']], ['hostGoto', 44, 70], ['wait', 'open:shutter', 5]],
  ['release'], ['when', (sim) => sim.control.mode !== 'body', ['release']],
  ['when', 'open:shutter', ['goto', 'n4'], ['goto', 56, 57], ['use', 'brk4'], ['grab', 'g6'], ['goto', 23, 49], ['grab', 'g5'], ['maybe', ['eat', 'barb']], ['maybe', ['eat', 'barback']]],
  ['when', '!open:shutter', ['maybe', ['grab', 'g12']], ['surge', 'win1'], ['goto', 'n5'], ['surge', 'win2'], ['maybe', ['eat', 'barback']]], // somebody was shot on the way
  ['grab', 'h2'], ['when', '!broken:h2', ['goto', 'n5'], ['goto', 14, 55], ['grab', 'h2']], ['goto', 'n6'],
  ['grab', 'g11'], ['goto', 57, 33], ['grab', 'g8'], ['eat', 'flyg'], ['hose', 'carys'], ['thread', 'carys'], ['wait', 'open:trunk', 20], ['release'], ['wait', 1.5], ['maybe', ['eat', 'last1']], ['maybe', ['eat', 'last2']], ['goto', 'n7'], ...top,
];
