import { turned, quiet } from './cues.js';

// The bot's way through Crew Quarters: mostly as other people.
export const walkthrough = [
  ['grab', 'laundryVent'], ['goto', 'nest1'], ['grab', 'linenIn'], ['grab', 'linenVent'], ['wait', 2], ['thread', 'linen'], ['hostGoto', 'mPanel'], ['use', 'shutterPanel'], ['release'],
  ['grab', 'passageVent'], ['goto', 'nest2'], ['goto', 57, 27],
  // The corridor: the guard from behind, then up into the vent.
  ['ambush', 'hollis', turned('hollis', -1, 30, 50)], ['grab', 'corrVentB'], ['goto', 'nest3'],
  ['grab', 'bunkVent'], ['pick', 'mem.sock'], ['eat', 'ewan'], ['grab', 'cabinVent'], ['pick', 'mem.letter'],
  // Farida opens the mess and puts the lights out for the cake.
  ['goto', 42, 18], ['wait', (s) => Math.abs(s.byId('farida').x - 44) < 7 && s.byId('farida').y < 25, 60], ['thread', 'farida'], ['hostGoto', 'messLights'], ['use', 'messLights'], ['wait', 2], ['release'],
  ['grab', 'messVent'], ['goto', 67, 16], ['grab', 'hoodVent'], ['goto', 'mHood'],
  // The steward calls the officer over, under the open vent.
  ['grab', 'hood'], ['thread', 'steward'], ['cycle'], ['grab', 'nookVent'], ['grab', 'nookTop'], ['goto', 'nest4'], ['goto', 105, 5], ['cycle'],
  ['hostGoto', 105, 12], ['call'], ['wait', (s) => Math.abs(s.byId('mate').x - 105) < 3, 20], ['release'], ['thread', 'mate'],
  // His pistol, his friends, his door.
  ['fire', 'escort', 8], ['cycle'], ['goto', 126, 3], ['cycle'], ['hostGoto', 'mNavy'], ['cycle'], ['grab', 'tableVent'], ['goto', 139, 11], ['cycle'], ['release'], ['goto', 'nest5'],
  // The post: one guard shoots the other, the body does the rest.
  ['grab', 'postVentHigh'], ['goto', 131, 28], ['goto', 123, 28], ['grab', 'postVentA'], ['thread', 'postA'], ['fire', 'postB', 8], ['release'], ['maybe', ['eat', 'postA']], ['maybe', ['eat', 'postB']],
  ['use', 'hatchLever'], ['wait', 'open:hatch'], ['goto', 'down'],
];
