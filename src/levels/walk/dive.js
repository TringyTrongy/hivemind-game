// Down the wire, across the four shelves, and the line goes on.
const at = (test) => (sim) => test(sim.byId('emrys'));
export const walkthrough = [
  ['wait', at((h) => h.y > 31), 60], ['stick', 1, 0, at((h) => h.x > 45)], ['stick', 0, 0, at((h) => h.y > 54)],
  ['stick', -1, 0, at((h) => h.x < 17)], ['stick', 0, 1, at((h) => h.y > 76)],
  ['stick', 1, 0, at((h) => h.x > 47)], ['stick', 0, 0, at((h) => h.y > 103)],
  ['stick', -1, 0, at((h) => h.x < 26)], ['wait', 14], ['press', 'use'], ['wait', 1], ['press', 'use'], ['wait', 60],
];
