import { turned } from './cues.js';

// The bot's way through the Engine Room: a valve as Arul, a valve by force, the chief through her glass floor.
export const walkthrough = [
  ['goto', 'nest1'], ['wait', 2], ['surge', 'boards'], ['ambush', 'desta', turned('desta', 1, 26, 44)],
  ['surge', 'floorBoards'], ['maybe', ['eat', 'steamGuard']], ['goto', 'nest3'], ['pick', 'mem.chalk'], ['goto', 10, 25], ['goto', 10, 34],
  // Arul has the orange card. Two jets between him and the valve.
  ['thread', 'arul'], ['hostGoto', 'mValveA'], ['use', 'valveA'], ['release'], ['maybe', ['eat', 'zainab']],
  ['goto', 'nest3'], ['grab', 'heavyA'], ['ambush', 'abel', turned('abel', 1), 5],
  // Over the engine and round to the boilers by the vent.
  ['maybe', ['ambush', 'goran', turned('goran', 1)]], ['grab', 'hallVentR'], ['goto', 'nest5'], ['grab', 'boilerVent'], ['eat', 'trimmer'],
  ['goto', 116, 13], ['throwAt', 'fuel@121.6,15', 'stoker'], ['maybe', ['eat', 'stoker']], ['goto', 130, 13], ['ambush', 'boilerGuard', turned('boilerGuard', 1)],
  ['use', 'valveB'], ['goto', 'nest5'],
  ['goto', 74, 18], ['surge', 'glassFloor'], ['eat', 'ruta'], ['pick', 'mem.photo'], ['use', 'stopLever'], ['wait', 5],
  // Two cranks, three lamps in the dark.
  ['maybe', ['eat', 'late2']], ['use', 'crankA'], ['maybe', ['eat', 'late3']], ['use', 'crankB'], ['wait', 'open:tunnelDoor'],
  ['goto', 'nest6'], ['surge', 'tunnelBoards'], ['maybe', ['eat', 'tunnelGuard']], ['goto', 'down'],
];

// The same deck when nobody with a card is left: the heavy hatch under the cell, and everything by claw.
export const claws = [
  ['goto', 'nest1'], ['wait', 1], ['surge', 'boards'], ['maybe', ['eat', 'desta']], ['surge', 'floorBoards'], ['maybe', ['eat', 'steamGuard']], ['goto', 'nest3'], ['goto', 10, 34],
  ['eat', 'arul'], ['eat', 'zainab'], ['goto', 28, 42], ['grab', 'cellHatch'], ['use', 'valveA'],
  ['grab', 'sumpGate'], ['goto', 'nest4'], ['goto', 97, 25], ['surge', 'oilDoor'], ['pick', 'oilEgg'], ['surge', 'oilHatch'], ['maybe', ['eat', 'stoker']],
  ['use', 'valveB'], ['grab', 'boilerVent'], ['goto', 'nest5'], ['grab', 'hallVentR'], ['goto', 74, 18], ['surge', 'glassFloor'], ['maybe', ['eat', 'ruta']], ['use', 'stopLever'],
  ['wait', 5], ['use', 'crankB'], ['use', 'crankA'], ['wait', 'open:tunnelDoor'], ['surge', 'tunnelBoards'], ['goto', 'down'],
];

// Almost everything as somebody: Arul for the port valve, a guard for the starboard one, Goran on the stop lever.
export const disguise = [
  ['goto', 'nest1'], ['wait', 1], ['surge', 'boards'], ['ambush', 'desta', turned('desta', 1, 26, 44)], ['surge', 'floorBoards'], ['maybe', ['eat', 'steamGuard']], ['goto', 'nest3'], ['goto', 10, 34],
  ['thread', 'arul'], ['hostGoto', 'mValveA'], ['use', 'valveA'], ['release'], ['goto', 'nest3'], ['grab', 'workVent'], ['grab', 'hallVent'], ['goto', 'nest2'],
  ['grab', 'hallVentR'], ['goto', 'nest5'], ['grab', 'boilerVent'], ['goto', 129, 13], ['thread', 'boilerGuard'], ['use', 'valveB'], ['release'], ['goto', 'nest5'],
  ['goto', 97, 10], ['thread', 'goran'], ['cycle'], ['goto', 88, 10], ['cycle'], ['maybe', ['use', 'stopLever']], ['release'], ['when', '!flag:stopped', ['goto', 74, 18], ['surge', 'glassFloor'], ['use', 'stopLever']], ['wait', 5], ['use', 'crankA'], ['use', 'crankB'], ['wait', 'open:tunnelDoor'], ['goto', 'nest6'], ['surge', 'tunnelBoards'], ['goto', 'down'],
];
