// The last deck, three ways. A bot run ends in `sim.flags['ending.take' | 'ending.release' | 'ending.alone']`.
const gather = [
  ['goto', 17, 12], ['thread', 'store1'], ['wait', 'threads>=2'], ['wait', 2], ['goto', 35, 11], ['thread', 'prep1'], ['wait', 'flag:three', 30], ['pick', 'mem.crewlist'],
  ['goto', 51, 13], ['wait', 1], ['goto', 53, 21], ['use', 'val1'], ['use', 'val2'], ['pick', 'mem.ping'], ['goto', 'n2'], ['goto', 73, 13], ['goto', 64, 11], ['thread', 'gal1'], ['wait', 2],
  ['goto', 80, 13], ['wait', 2], ['grab', 'jam'], ['goto', 87, 12], ['thread', 'jam1'], ['wait', 2], ['goto', 80, 13], ['wait', 1], ['goto', 'n3'], ['maybe', ['thread', 'arul']], ['wait', 6], ['goto', 90, 24], ['wait', 5], ['maybe', ['thread', 'gun1']], ['wait', 'flag:five', 40],
  ['goto', 'n4'], ['maybe', ['thread', 'anselm']], ['wait', 'flag:chains', 60], ['wait', 'flag:open', 20], ['pick', 'mem.stool'],
];
export const walkthrough = [...gather, ['goto', 126, 34], ['wait', 1], ['goto', 126, 50], ['wait', 6], ['goto', 116, 72], ['goto', 122, 98], ['wait', 13]];
export const alternative = [...gather, ['goto', 126, 24], ['wait', 7], ...Array.from({ length: 30 }, () => ['when', 'threads>=1', ['release'], ['press', 'release'], ['wait', 1]]), ['expect', 'threads<=0'], ['goto', 126, 50], ['goto', 116, 72], ['goto', 122, 98], ['wait', 13]];
// Nobody left: every door, every chain by hand.
export const alone = [
  ['eat', 'store1'], ['eat', 'store2'], ['goto', 36, 11], ['eat', 'prep1'], ['grab', 'gr1'], ['goto', 48, 4], ['grab', 'gr2'], ['goto', 51, 13], ['goto', 53, 21], ['use', 'val1'], ['use', 'val2'], ['goto', 'n2'], ['goto', 73, 13], ['goto', 61, 12], ['maybe', ['eat', 'gal1']],
  ['goto', 80, 13], ['goto', 'n3'], ['maybe', ['eat', 'gun1'], ['eat', 'gun2']], ['grab', 'gr3'], ['goto', 104, 16], ['grab', 'gr4'], ['goto', 'n4'], ['wait', 5], ['maybe', ['eat', 'late1']], ['maybe', ['eat', 'late2']],
  ...['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map((c) => ['use', c + '.chain']), ['wait', 'flag:open', 20], ['goto', 126, 50], ['goto', 116, 72], ['goto', 122, 98], ['wait', 13],
];
// The same crowd led by one of its own (`all`) instead of by the body.
export const led = [
  ['goto', 17, 12], ['thread', 'store1'], ['wait', 1], ['maybe', ['thread', 'marisol']], ['wait', 1], ['all'], ['hostGoto', 36, 14], ['all'], ['goto', 36, 11], ['thread', 'prep1'], ['wait', 'flag:three', 30],
  ['goto', 53, 21], ['use', 'val1'], ['use', 'val2'], ['goto', 73, 13], ['thread', 'gal1'], ['all'], ['hostGoto', 78, 14], ['hostGoto', 82, 27], ['hostGoto', 90, 27], ['wait', 'flag:five', 40], ['hostGoto', 112, 27], ['wait', 'flag:open', 60], ['release'], ['wait', 1], ['when', (sim) => sim.control.mode !== 'body', ['all']], ['goto', 126, 50], ['wait', 8], ['goto', 116, 72], ['goto', 122, 98], ['wait', 13],
];
