// One go at the crane: somebody in the seat, somebody on the plate, both hands at once.
const crane = (seat, plate) => [
  ['release'], ['goto', 104, 36], ['thread', seat], ['hostGoto', 'slew'], ['cycle'], ['goto', 97, 36], ['thread', plate], ['all'], ['all'], ['cycle'], ['when', (s) => s.control.mode !== 'body', ['cycle']], ['when', (s) => s.control.mode !== 'body', ['cycle']],
  ['goto', 112, 35], ['cycle'], ['when', (s) => s.control.id !== plate, ['cycle']], ['hostGoto', 'z.plate'], ['all'], ['press', 'use'], ['wait', 'flag:swing', 4],
];
// The brake by hand, with whoever can still be found for the plate.
const brake = (...who) => who.map((id) => ['when', ['!flag:swing', '!dead:' + id], ['maybe', ['release'], ['goto', id, { near: 6 }], ['thread', id], ['hostGoto', 'z.plate'], ['cycle'], ['use', 'brake'], ['wait', 'flag:swing', 4]]]);
// It does not matter much who ends up at the second console, so a wrong catch is as good as a right one.
const hatch = (left, right) => [
  ['release'], ['goto', 32, 25], ['thread', left], ['hostGoto', 'con.a'], ['cycle'], ['goto', 40, 14], ['goto', 40, 25], ['maybe', ['thread', right]], ['hostGoto', 'con.b'], ['all'], ['press', 'use'], ['wait', 'open:hatch', 4],
];

// Muster A: along the ceiling, out of the lamp, down on them; then both handles from the middle of the room.
const lobby = [['goto', 124, 24], ['goto', 130, 22, { dim: true }], ['goto', 136, 24, { dim: true }], ['use', 'brk.lobby'], ['maybe', ['eat', 'lob1']], ['maybe', ['eat', 'lob2']], ['maybe', ['eat', 'lob3']], ['goto', 'n4'], ['goto', 135, 26], ['use', 'storm.a'], ['use', 'storm.b'], ['wait', 1], ['when', '!open:storm', ['use', 'storm.a'], ['use', 'storm.b'], ['wait', 1]], ['expect', 'open:storm']];

// The Weather Deck with other people's hands: two at the hatch, two at the crane.
export const walkthrough = [
  ['goto', 'n1'], ['goto', 14, 27], ['eat', 'lindiwe'], ['goto', 24, 19], ['goto', 32, 25], ['use', 'brk.mast'],
  ['maybe', ...hatch('deck1', 'brid')], ['when', '!open:hatch', ['maybe', ...hatch('deck1', 'deck2')]], ['when', '!open:hatch', ...hatch('deck2', 'brid')], ['release'],
  ['goto', 'n2'], ['grab', 'shell'], ['goto', 66, 33], ['goto', 73, 33], ['goto', 87, 35], ['goto', 'n3'],
  ['goto', 105, 34], ['eat', 'ibrahim'], ['maybe', ...crane('rig2', 'rig1')], ['when', '!flag:swing', ['maybe', ...crane('halvard', 'rig1')]], ['when', '!flag:swing', ['maybe', ...crane('rig2', 'halvard')]], ['when', '!flag:swing', ['release'], ['surge', 'weld']], ...brake('line3', 'joaquim', 'line2', 'pavlo', 'rig1', 'halvard'),
  ['release'], ['wait', 'open:big', 6], ['when', '!open:weld', ['surge', 'weld']], ['maybe', ['eat', 'line2']], ...lobby, ['grab', 'vent'], ['goto', 145, 20], ['goto', 'out'],
];
// Over the top: the container wall, the derrick, a long jump to the boom. One mind on the plate, and the brake by hand.
export const alternative = [
  ['goto', 24, 19], ['goto', 50, 20], ['eat', 'hawk'], ['goto', 54, 14, { dim: true }], ['goto', 67, 11, { dim: true }], ['grab', 'arc2'], ['pick', 'k3'], ['goto', 'n5'],
  ...brake('line3', 'joaquim', 'line2'), ['wait', 'open:big', 6], ['release'], ...lobby, ['grab', 'vent'], ['goto', 'out'],
];
