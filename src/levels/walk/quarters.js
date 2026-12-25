import { turned, quiet } from './cues.js';

// The bot's way through Crew Quarters: mostly as other people.
export const walkthrough = [
  ['grab', 'laundryVent'], ['goto', 'nest1'], ['grab', 'linenIn'], ['grab', 'linenVent'], ['wait', 2], ['thread', 'linen'], ['hostGoto', 'mPanel'], ['use', 'shutterPanel'], ['release'],
  ['grab', 'passageVent'], ['goto', 'nest2'],
  // The corridor: the guard from behind while the medic is elsewhere, then up into the vent.
  ['goto', 40, 29], ['maybe', ['wait', (s) => s.byId('farida').x < 44 && s.byId('farida').y < 25, 20]], ['goto', 57, 27], ['ambush', 'hollis', turned('hollis', -1, 30, 50)], ['grab', 'corrVentB'], ['goto', 'nest3'],
  ['grab', 'bunkVent'], ['pick', 'mem.sock'], ['eat', 'ewan'], ['grab', 'cabinVent'], ['pick', 'mem.letter'],
  // Farida opens the mess and puts the lights out for the cake.
  ['goto', 42, 18], ['when', '!dead:farida', ['maybe', ['wait', (s) => Math.abs(s.byId('farida').x - 44) < 7 && s.byId('farida').y < 25, 60], ['thread', 'farida'], ['hostGoto', 'messLights'], ['use', 'messLights'], ['wait', 2]], ['release']],
  ['grab', 'messVent'], ['goto', 67, 16], ['grab', 'hoodVent'], ['goto', 'mHood'],
  // The steward calls the officer over, under the open vent.
  ['grab', 'hood'], ['maybe', ['thread', 'steward'], ['use', 'damperLever'], ['wait', 'open:damper'], ['cycle']], ['when', '!open:damper', ['release'], ['use', 'damperLever'], ['wait', 'open:damper']],
  ['grab', 'nookVent'], ['grab', 'nookTop'], ['goto', 'nest4'], ['goto', 105, 5],
  ['maybe', ['cycle'], ['hostGoto', 105, 12], ['call'], ['wait', (s) => Math.abs(s.byId('mate').x - 105) < 3, 20], ['release'], ['thread', 'mate']], ['when', '!held:mate', ['release']],
  // His pistol, his friends, his door.
  ['maybe', ['fire', 'escort', 8], ['cycle'], ['goto', 126, 3], ['cycle'], ['hostGoto', 'mNavy'], ['cycle']], ['grab', 'tableVent'],
  ['when', '!held:mate', ['maybe', ['eat', 'escort']], ['use', 'doorBreaker'], ['wait', 'open:navyDoor']], ['when', ['!open:navyDoor', '!held:mate'], ['use', 'doorBreaker'], ['wait', 2]], ['goto', 139, 11], ['when', 'held:mate', ['cycle'], ['release']], ['goto', 'nest5'],
  // The post: one guard shoots the other, the body does the rest.
  ['grab', 'postVentHigh'], ['goto', 131, 25], ['goto', 123, 25], ['grab', 'postVentA'], ['maybe', ['thread', 'postA'], ['fire', 'postB', 8]], ['release'], ['maybe', ['eat', 'postA']], ['maybe', ['eat', 'postB']], ['maybe', ['eat', 'postC']],
  ['use', 'hatchLever'], ['wait', 'open:hatch'], ['goto', 'down'],
];

// From the vent over the officers to the exit, without asking anybody.
const byForce = [
  ['goto', 111, 3], ['grab', 'tableVent'], ['grab', 'chandelier'], ['maybe', ['eat', 'mate']], ['maybe', ['eat', 'escort']], ['use', 'doorBreaker'], ['wait', 'open:navyDoor'],
  ['goto', 'nest5'], ['grab', 'postVentHigh'], ['goto', 132, 25], ['grab', 'postVentB'], ['maybe', ['eat', 'postB']], ['maybe', ['eat', 'postC']], ['maybe', ['eat', 'postA']], ['use', 'hatchLever'], ['wait', 'open:hatch'], ['goto', 'down'],
];

// Nobody is worn; the pipe instead of the panel, claws instead of cards.
export const claws = [
  ['grab', 'laundryVent'], ['goto', 'nest1'], ['grab', 'linenIn'], ['grab', 'linenVent'], ['eat', 'linen'],
  ['shed', 4], ['goto', 46, 29], ['grab', 'passageVent'], ['goto', 'nest2'], ['maybe', ['eat', 'relief']],
  ['goto', 57, 26], ['ambush', 'hollis', turned('hollis', -1, 30, 50)], ['maybe', ['eat', 'farida']], ['grab', 'corrVentB'], ['goto', 'nest3'],
  ['grab', 'messVent'], ['grab', 'messA'], ['grab', 'messB'], ['grab', 'messC'], ['maybe', ['eat', 'guestB']], ['maybe', ['grab', 'hoodVent']], ['grab', 'hood'], ['eat', 'steward'], ['maybe', ['eat', 'potwash']], ['use', 'damperLever'], ['wait', 'open:damper'], ['grab', 'nookVent'], ['grab', 'nookTop'], ['goto', 'nest4'],
  ...byForce,
];

// Round the party by the low rooms: hosts hold doors open for the body.
export const below = [
  ['grab', 'laundryVent'], ['goto', 'nest1'], ['grab', 'linenIn'], ['grab', 'linenVent'], ['thread', 'linen'], ['hostGoto', 'mPanel'], ['use', 'shutterPanel'], ['release'], ['grab', 'passageVent'], ['goto', 'nest2'],
  ['eat', 'linen'], ['goto', 57, 31], ['ambush', 'hollis', turned('hollis', -1, 30, 50)], ['goto', 46, 30],
  ['maybe', ['wait', (s) => s.byId('farida').y > 33 && s.byId('farida').x < 54, 45], ['thread', 'farida'], ['hostGoto', 61.5, 35], ['cycle'], ['goto', 67, 34], ['cycle']], ['release'], ['grab', 'sickIn'],
  ['maybe', ['thread', 'patient'], ['hostGoto', 87.5, 35], ['cycle'], ['goto', 92, 33], ['cycle']], ['release'], ['grab', 'sickVent'], ['grab', 'pantryVent'], ['maybe', ['pick', 'pantryEgg']],
  ['grab', 'pantryLift'], ['grab', 'plateLift'], ['eat', 'potwash'], ['use', 'damperLever'], ['wait', 'open:damper'], ['grab', 'hood'], ['grab', 'nookVent'], ['grab', 'nookTop'], ['goto', 'nest4'],
  ...byForce,
];
