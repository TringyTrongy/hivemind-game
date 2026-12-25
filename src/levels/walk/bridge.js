// Carys walks under the hoist: the anchor needs a second to come down, and she keeps walking.
const under = (sim) => { const h = sim.byId('carys'); return !h.alive || Math.abs(h.x + h.vx * 1.05 - 40) < 0.4; };
// Hanneke calls the bridge, the captain turns the ship.
const top = [['thread', 'hanneke'], ['use', 'knock'], ['wait', 'open:red', 5], ['release'], ['goto', 24, 20], ['goto', 34, 13], ['wait', 1], ['thread', 'captain'], ['wait', 2], ['use', 'wheel'], ['release'], ['wait', 'open:lift', 15], ['pick', 'mem.coat'], ['goto', 'out']];
// Up the tower with other people's hands: the steward and the mate open the cabins, the mate uses the ship's address to
// empty the barricade, the winchman drops the hoist, the captain turns the wheel.
export const walkthrough = [
  ['goto', 'n1'], ['wait', (sim) => sim.byId('steward').x < 15.5, 60], ['thread', 'steward'], ['hostGoto', 17, 98], ['cycle'], ['goto', 24, 95],
  ['cycle'], ['hostGoto', 30, 98], ['cycle'], ['goto', 36, 95], ['cycle'], ['release'], ['thread', 'mate3'], ['hostGoto', 44, 98], ['cycle'], ['goto', 48, 95], ['goto', 'n2'],
  ['cycle'], ['hostGoto', 50, 83], ['cycle'], ['grab', 'g2'], ['goto', 31, 75], ['cycle'], ['hostGoto', 18, 83], ['cycle'],
  ['grab', 'g4'], ['goto', 'n3'], ['goto', 18, 67], ['cycle'], ['hostGoto', 15, 70], ['maybe', ['use', 'mic'], ['wait', 9]], ['when', (sim) => sim.control.mode !== 'body', ['cycle']],
  ['surge', 'win1'], ['goto', 7, 69], ['goto', 'n5'], ['surge', 'win2'], ['goto', 14, 55], ['maybe', ['eat', 'cosmin']], ['grab', 'h2'], ['goto', 'n6'],
  ['grab', 'g11'], ['goto', 57, 33], ['grab', 'g8'], ['eat', 'flyg'], ['goto', 57, 33], ['goto', 24, 33], ['grab', 'g7'], ['maybe', ['eat', 'winchg']], ['goto', 23, 33], ['thread', 'winchman'], ['hostGoto', 'hoist'], ['maybe', ['wait', under, 40], ['use', 'hoist'], ['wait', 1.5]], ['release'],
  ['when', (sim) => !sim.byId('carys').open, ['hose', 'carys']], ['thread', 'carys'], ['wait', 'open:trunk', 20], ['release'], ['goto', 'n7'], ...top,
];
// The same tower with teeth: linen passage, ceiling duct, the storm outside, the back of the barricade, the hose.
export const alternative = [
  ['goto', 'n1'], ['grab', 'h1'], ['goto', 30, 87], ['eat', 'laundry'], ['grab', 'g1'], ['goto', 'n2'], ['goto', 56, 96], ['grab', 'store'], ['pick', 'mem.ring'], ['goto', 'n2'],
  ['grab', 'g2'], ['goto', 36, 75], ['grab', 'g3'], ['eat', 'clerk'], ['goto', 30, 75], ['grab', 'g4'], ['goto', 14, 75], ['goto', 'n3'],
  ['surge', 'win1'], ['goto', 7, 69], ['eat', 'lookout'], ['goto', 'n5'], ['surge', 'win2'], ['goto', 14, 57], ['eat', 'barb'], ['eat', 'cosmin'], ['grab', 'h2'], ['goto', 'n6'],
  ['grab', 'g11'], ['goto', 57, 33], ['grab', 'g8'], ['eat', 'flyg'], ['hose', 'carys'], ['eat', 'carys'], ['wait', 'open:trunk', 20], ['goto', 'n7'],
  ['grab', 'g10'], ['pick', 'mem.coat'], ['goto', 24, 20], ['goto', 43, 13], ['eat', 'captain'], ['eat', 'nazim'], ['use', 'wheel2'], ['wait', 'open:lift', 15], ['goto', 'out'],
];
