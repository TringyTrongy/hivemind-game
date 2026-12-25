// The bot's way through The Tank: ambushes from the vents, the breaker, the booth, the cold store, up the hall.
import { turned } from './cues.js';

export const walkthrough = [
  ['wait', 2], ['goto', 'mCrack'], ['wait', 'flag:freed'], ['wait', 1.5],
  ['wait', (s) => s.byId('jiayi').state !== 'scripted' || s.byId('jiayi').x > 38, 12],
  ['grab', 'doorLamp'], ['goto', 37, 24], ['eat', 'jiayi'], ['pick', 'mem.kettle'], ['wait', 2],
  ['grab', 'vent1'], ['goto', 'nest1'], ['goto', 60, 18], ['grab', 'vent2'], ['wait', 1], ['eat', 'bastien'], ['hum'],
  ['goto', 68, 12], ['grab', 'switchVent'], ['eat', 'sparks'], ['use', 'labBreaker'], ['goto', 75, 15],
  ['grab', 'vent4'], ['goto', 'mLab'], ['ambush', 'labGuard', turned('labGuard', 1, 80, 88)],
  ['eat', 'pilar'], ['maybe', ['throwAt', 'any', 'boothGlass']], ['when', '!open:boothGlass', ['grab', 'boothVent']], ['eat', 'oddny'], ['pick', 'mem.tape'],
  ['grab', 'boothHatch'], ['goto', 'nest2'], ['goto', 99, 28], ['ambush', 'coldGuard', turned('coldGuard', -1, 80, 97)], ['eat', 'coldTech'],
  // The cold door listens to a valve by the brine pumps, under the crawl.
  ['grab', 'crawlB'], ['goto', 67, 32], ['grab', 'brineVentB'], ['ambush', 'brineGuard', turned('brineGuard', -1, 57, 70)], ['eat', 'pumpman'], ['use', 'brineValve'], ['wait', 'open:coldDoor'],
  ['goto', 'nest3'], ['grab', 'riserLow'], ['goto', 133, 26], ['maybe', ['wait', turned('hallGuard', -1, 116, 126), 25]], ['grab', 'riserMid'], ['eat', 'hallGuard'],
  ['eat', 'labeller'], ['grab', 'riserHigh'], ['goto', 116, 3], ['grab', 'riserTop'], ['eat', 'yaw'], ['use', 'doorLever'], ['wait', 'open:out'],
  // Two more, with lamps: back over the ceiling and down behind them.
  ['goto', 101, 4], ['grab', 'landVent'], ['maybe', ['eat', 'relief2']], ['maybe', ['eat', 'relief1']], ['goto', 'nest4'], ['wait', 1], ['goto', 'mOut'], ['goto', 'up'],
];

// Loud: lamps out, in through the booth roof, straight up the shelves with what is lying about.
export const shelves = [
  ['goto', 'mCrack'], ['wait', 'flag:freed'], ['eat', 'jiayi'], ['grab', 'vent1'], ['grab', 'vent2'], ['eat', 'bastien'], ['grab', 'vent4'], ['grab', 'labA'], ['eat', 'labGuard'], ['eat', 'pilar'],
  ['grab', 'boothVent'], ['eat', 'oddny'], ['grab', 'boothHatch'], ['goto', 'nest2'], ['grab', 'coldB'], ['maybe', ['eat', 'coldGuard']], ['grab', 'crawlB'], ['goto', 53, 32], ['grab', 'brineVentA'], ['use', 'brineValve'], ['maybe', ['eat', 'pumpman']], ['wait', 'open:coldDoor'], ['goto', 'nest3'], ['maybe', ['eat', 'packer']], ['throwAt', 'any', 'hallGuard'], ['maybe', ['eat', 'hallGuard']], ['maybe', ['eat', 'labeller']], ['maybe', ['eat', 'yaw']], ['use', 'doorLever'], ['wait', 'open:out'], ['maybe', ['throwAt', 'any', 'relief1']], ['maybe', ['eat', 'relief1']], ['maybe', ['eat', 'relief2']], ['goto', 'up'],
];

// The end of the deck as somebody else: Yaw opens his own door, and talks to whoever comes through it.
export const strand = [
  ...walkthrough.slice(0, walkthrough.findIndex((s) => s[1] === 'riserHigh')),
  ['grab', 'riserHigh'], ['goto', 116, 3], ['grab', 'riserTop'], ['goto', 116, 4], ['thread', 'yaw'], ['use', 'doorLever'], ['wait', 'open:out'], ['wait', (s) => s.byId('yaw').suspect > 0 || s.byId('yaw').known, 20],
  ['release'], ['goto', 101, 4], ['grab', 'landVent'], ['maybe', ['eat', 'relief2']], ['maybe', ['eat', 'relief1']], ['goto', 'nest4'], ['wait', 1], ['goto', 'mOut'], ['goto', 'up'],
];
