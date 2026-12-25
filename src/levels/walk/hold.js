// How to get through the Flooded Hold: the operator's hands for the lamps and the doors, then the pump technician's.
export const walkthrough = [
  ['eat', 'gauge'], ['goto', 'shaft'], ['goto', 8, 24], ['goto', 22, 30], ['pick', 'm1'],
  ['goto', 30, 35], ['pick', 'piece'], ['goto', 37, 34], ['goto', 45, 32],
  ['goto', 53, 34, { dim: true }], ['grab', 'a0'], ['grab', 'l3'], ['eat', 'checker'], ['maybe', ['eat', 'sione']], ['goto', 'n2'],
  ['goto', 70, 16], ['grab', 'g2'], ['thread', 'ottilie'], ['use', 'booth.lamps'], ['use', 'booth.door'], ['release'], ['eat', 'ottilie'],
  ['goto', 70, 16], ['goto', 55, 23], ['goto', 50, 30], ['grab', 'g1'], ['goto', 63, 44], ['pick', 'm2'], ['goto', 91, 46], ['goto', 'n3'],
  ['goto', 115, 30], ['goto', 122, 27], ['thread', 'haru'], ['use', 'floodpanel'], ['release'],
  ['goto', 'n3'], ['goto', 91, 40], ['wait', 'open:cover'], ['goto', 94, 12],
  ['eat', 't.harp2'], ['maybe', ['eat', 't.harp1']], ['grab', 'gate'], ['goto', 'n4'], ['thread', 'emrys'], ['wait', 6],
];
export const alternative = [
  ['goto', 'shaft'], ['goto', 22, 30], ['goto', 30, 35], ['pick', 'piece'], ['goto', 45, 32], ['goto', 53, 34, { dim: true }], ['grab', 'a0'], ['goto', 'n2'],
  ['grab', 'g1'], ['goto', 63, 44], ['goto', 82, 46], ['use', 'wheel'], ['goto', 'n3'],
  ['use', 'sv1'], ['goto', 122, 28], ['use', 'brk.sump'], ['grab', 'g3'], ['eat', 'imke'], ['use', 'sv2'],
  ['goto', 'n3'], ['goto', 91, 40], ['wait', 'open:cover'], ['goto', 94, 12], ['use', 'brk.top'], ['grab', 'gate'], ['eat', 'emrys'], ['wait', 6],
];
