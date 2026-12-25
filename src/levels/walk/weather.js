// The Weather Deck with other people's hands: two at the hatch, two at the crane.
export const walkthrough = [
  ['goto', 'n1'], ['goto', 14, 27], ['eat', 'lindiwe'], ['goto', 24, 19], ['goto', 32, 25], ['use', 'brk.mast'],
  ['thread', 'deck1'], ['hostGoto', 'con.a'], ['cycle'], ['goto', 40, 14], ['goto', 40, 25], ['thread', 'brid'], ['hostGoto', 'con.b'], ['all'], ['press', 'use'], ['wait', 'open:hatch', 4], ['release'],
  ['goto', 'n2'], ['grab', 'shell'], ['goto', 66, 35], ['goto', 76, 37], ['goto', 87, 35], ['goto', 'n3'],
  ['goto', 105, 34], ['eat', 'ibrahim'], ['thread', 'rig2'], ['hostGoto', 'slew'], ['cycle'], ['goto', 97, 36], ['thread', 'rig1'], ['cycle'], ['cycle'], ['goto', 112, 35], ['cycle'], ['hostGoto', 'z.plate'], ['all'], ['press', 'use'], ['wait', 'open:big', 6], ['release'],
  ['surge', 'weld'], ['maybe', ['eat', 'line2']], ['goto', 'n4'], ['grab', 'vent'], ['goto', 145, 20], ['goto', 'out'],
];
// Over the top: the container wall, the derrick, a long jump to the boom. One mind on the plate, and the brake by hand.
export const alternative = [
  ['goto', 24, 19], ['goto', 50, 20], ['goto', 54, 14, { dim: true }], ['goto', 67, 11, { dim: true }], ['grab', 'arc2'], ['pick', 'k3'],
  ['goto', 118, 13], ['thread', 'line3'], ['hostGoto', 'z.plate'], ['cycle'], ['use', 'brake'], ['wait', 'open:big', 6], ['release'], ['goto', 'n4'], ['grab', 'vent'], ['goto', 145, 20], ['goto', 'out'],
];
