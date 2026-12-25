// A small room with one of nearly everything, for tests and for tuning.
export default {
  id: 'test', deck: 0, name: 'Test Tank', theme: 'lab', floorMass: 3, startMass: 4, unlock: ['reach', 'hum', 'thread', 'surge', 'dim', 'chorus'],
  map: [
    '############################################################',
    '#..............#,,,,,,,,,,,,,,,,,#.........................#',
    '#...L......L...G,,###########,,,,G......L........L.........#',
    '#..............####.........####.#.........................#',
    '#..............#......L..........#.........................#',
    '#..............#.................#.....======H=====........#',
    '#.S............D.................C...........H.............#',
    '#..............D.................C...........H........F....#',
    '#...a..k..b....D...g....c...v....C..d...p....H...e..k.f....#',
    '#######..##############n###########################....#####',
    '#ooooo#..#ooooooo######n#########oooooooooooooooooo....ooooo#'.slice(0, 60),
    '#..N...........................P..M.......................X#',
    '#.........................m....P..........................X#',
    '############################################################',
  ].map((r) => r.replace(/o/g, '.')),
  legend: {
    S: { type: 'spawn' }, X: { type: 'exit', to: null }, N: { type: 'nest', id: 'nest' }, L: { type: 'lamp', kind: 'tube' }, F: { type: 'lamp', kind: 'arc', aim: 2.4, sweep: 0.5 },
    G: { type: 'door', kind: 'grate', under: ',' }, D: { type: 'door', kind: 'slide', id: 'd1' }, C: { type: 'door', kind: 'clear', color: 'orange', id: 'c1' }, P: { type: 'door', kind: 'plank', id: 'p1' },
    a: { type: 'human', kind: 'hand', id: 'ann', name: 'Ann' }, b: { type: 'human', kind: 'cook', id: 'bo', job: 'work' }, c: { type: 'human', kind: 'tech', id: 'cy', name: 'Cy' }, g: { type: 'human', kind: 'guard', id: 'gus', job: 'patrol', patrol: ['m1', 'm2'] },
    d: { type: 'mark', id: 'm3' }, e: { type: 'human', kind: 'guard', id: 'eli', face: -1 }, f: { type: 'human', kind: 'burner', id: 'flo', face: -1 }, k: { type: 'prop', kind: 'crate' }, m: { type: 'memory', key: 'mem.test' }, M: { type: 'prop', kind: 'fuel' },
    p: { type: 'panel', id: 'panel', do: [['toggle', 'c1']] }, v: { type: 'lever', id: 'lever', do: [['open', 'd1']] },
  },
  entities: [{ type: 'mark', id: 'm1', x: 17, y: 9 }, { type: 'mark', id: 'm2', x: 31, y: 9 }],
};
