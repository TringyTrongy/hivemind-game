// The bot's way through The Tank: ambushes from the vents, the breaker, the booth, the cold store, up the hall.
import { turned } from './cues.js';

export const walkthrough = [
  ['wait', 2], ['goto', 'mCrack'], ['wait', 'flag:freed'], ['wait', 1.5],
  ['wait', (s) => s.byId('jiayi').state !== 'scripted' || s.byId('jiayi').x > 38, 12],
  ['grab', 'doorLamp'], ['goto', 37, 24], ['eat', 'jiayi'], ['pick', 'mem.kettle'], ['wait', 2],
  ['grab', 'vent1'], ['goto', 'nest1'], ['goto', 60, 18], ['grab', 'vent2'], ['wait', 1], ['eat', 'bastien'], ['hum'],
  ['goto', 68, 12], ['grab', 'switchVent'], ['eat', 'sparks'], ['use', 'labBreaker'], ['goto', 75, 15],
  ['grab', 'vent4'], ['goto', 'mLab'], ['wait', turned('labGuard', 1, 80, 88), 30], ['eat', 'labGuard'],
  ['eat', 'pilar'], ['throwAt', 'any', 'boothGlass'], ['eat', 'oddny'], ['pick', 'mem.tape'],
  ['grab', 'boothHatch'], ['goto', 'nest2'], ['goto', 99, 30], ['wait', turned('coldGuard', -1, 80, 97), 30], ['eat', 'coldGuard'], ['eat', 'coldTech'],
  ['goto', 'nest3'], ['grab', 'riserLow'], ['goto', 133, 26], ['wait', turned('hallGuard', -1, 116, 126), 40], ['grab', 'riserMid'], ['eat', 'hallGuard'],
  ['goto', 116, 3], ['grab', 'riserTop'], ['eat', 'yaw'], ['use', 'doorLever'], ['wait', 'open:out'], ['goto', 'nest4'], ['wait', 1], ['goto', 'mOut'], ['goto', 'up'],
];
