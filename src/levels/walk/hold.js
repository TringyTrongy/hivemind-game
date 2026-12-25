// How to get through the Flooded Hold: the operator's hands for the lamps and the doors, then the pump technician's.
export const walkthrough = [
  ['eat', 'gauge'], ['goto', 'shaft'], ['goto', 8, 24], ['goto', 22, 30], ['pick', 'k1'],
  ['goto', 30, 35], ['pick', 'piece'], ['goto', 37, 34], ['goto', 45, 32],
  ['goto', 53, 34, { dim: true }], ['grab', 'a0'], ['grab', 'l3'], ['eat', 'checker'], ['maybe', ['eat', 'sione']], ['goto', 'n2'],
  ['goto', 70, 16], ['grab', 'g2'], ['maybe', ['thread', 'ottilie'], ['use', 'booth.lamps'], ['use', 'booth.door'], ['release'], ['eat', 'ottilie']], ['release'],
  ['goto', 70, 16], ['goto', 55, 23], ['goto', 50, 30], ['grab', 'g1'], ['goto', 63, 44], ['goto', 'nb'], ['when', '!flag:pumpopen', ['goto', 91, 46], ['use', 'wheel']], ['goto', 91, 46], ['goto', 'n3'], ['goto', 114, 40], ['goto', 125, 38, { dim: true }], ['goto', 'n5'],
  ['goto', 142, 27], ['maybe', ['thread', 'haru'], ['use', 'floodpanel']], ['release'], ['when', '!flag:v1', ['use', 'sv1'], ['goto', 142, 28], ['grab', 'g3'], ['use', 'sv2']],
  ['goto', 125, 38], ['goto', 'n3'], ['goto', 'n6'], ['wait', 'open:cover'], ['goto', 94, 12],
  ['eat', 't.harp2'], ['maybe', ['eat', 't.harp1']],
  // The lock of the chamber is worked from the stores, past one more lamp.
  ['goto', 68, 11, { dim: true }], ['maybe', ['eat', 't.harp3']], ['surge', 'store'], ['maybe', ['pick', 'spare']], ['maybe', ['eat', 't.store']], ['use', 'lockLever'], ['goto', 88, 9, { dim: true }], ['grab', 'gate'], ['goto', 'n4'], ['thread', 'emrys'], ['wait', 6],
];
export const alternative = [
  ['goto', 'shaft'], ['goto', 22, 30], ['goto', 30, 35], ['pick', 'piece'], ['goto', 45, 32], ['goto', 53, 34, { dim: true }], ['grab', 'a0'], ['goto', 'n2'],
  ['grab', 'g1'], ['goto', 63, 44], ['goto', 84, 44], ['use', 'wheel'], ['goto', 'n3'], ['goto', 125, 38, { dim: true }], ['goto', 'n5'],
  ['use', 'sv1'], ['goto', 142, 28], ['use', 'brk.sump'], ['grab', 'g3'], ['eat', 'hider'], ['use', 'sv2'],
  ['goto', 125, 38], ['goto', 'n3'], ['goto', 'n6'], ['wait', 'open:cover'], ['goto', 94, 12], ['use', 'brk.top'], ['goto', 68, 11, { dim: true }], ['surge', 'store'], ['use', 'lockLever'], ['maybe', ['pick', 'spare']], ['goto', 88, 9, { dim: true }], ['grab', 'gate'], ['eat', 'emrys'], ['wait', 6],
];
