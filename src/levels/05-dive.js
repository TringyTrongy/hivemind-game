import { crew } from '../story/crew.js';
import { drawMap, mark, zone, human, lamp, deco, device } from './draw.js';

// The Dive, two days ago. You are Emrys in the suit, and there is nothing to fight. 640 metres in 116 rows:
// the stage goes down, then four shelves joined by drops, each one darker. The lamp dies on the last drop.
const W = 64, H = 124;
const d = drawMap(W, H, '~');
const wave = (v, seed) => Math.sin(v * 0.31 + seed) + 0.6 * Math.sin(v * 0.83 + seed * 2.7) + 0.35 * Math.sin(v * 1.9 + seed * 5.1);
const leftWall = (y) => (y > 96 ? 1 : Math.round(4 + 1.4 * wave(y, 1) + Math.min(3, y / 30)));
const rightWall = (y) => Math.round(59 + 1.4 * wave(y, 4) - Math.min(3, y / 34));

// The walls of the trench. The left one ends at the Sill: past it there is no wall, and no bottom.
for (let y = 6; y < H; y++) d.box(0, y, leftWall(y), y + 1, '#').box(rightWall(y), y, W, y + 1, '#');
d.box(0, 0, W, 4, '#').box(9, 1, 20, 4, '.'); // the hull and its moon pool

// A shelf of rock from one wall out to `tip`: a walkable top with single steps, thinner toward the end.
function shelf(tip, top, wall, thick) {
  const dir = Math.sign(tip - wall), len = Math.abs(tip - wall);
  for (let i = 0; i <= len; i++) {
    const x = tip - dir * i, y = top + Math.round(0.45 + 0.45 * wave(x * 0.8, top)), low = top + 1 + Math.round(thick * Math.sqrt(i / len) + 0.8 * wave(x, top + 3));
    d.box(x, Math.max(top - 1, y), x + 1, Math.max(y + 1, low), '#');
  }
}
shelf(41, 34, 0, 9);
shelf(21, 56, 63, 9);
shelf(43, 79, 0, 8);
shelf(17, 105, 63, 20);
d.box(17, 102, 19, 107, '#').box(16, 104, 18, 112, '#'); // the lip of the Sill
for (let x = 33; x < 43; x++) d.box(x, 82, x + 1, Math.round(97 - Math.abs(x - 38) * 1.1 + 0.8 * wave(x, 9)), '#'); // a curtain of rock: nobody drifts past the Sill


// An older ship on the second shelf, broken open at both ends. You can walk through her or over her.
d.box(27, 47, 43, 48, '#').box(29, 46, 38, 47, '#').box(27, 48, 43, 57, '.').box(27, 48, 28, 51, '#').box(42, 48, 43, 50, '#').box(35, 48, 36, 51, '#').box(27, 56, 43, 58, '#');

// Single holes inside the rock look like mistakes, so they are filled.
function solidify(rows) {
  const at = (x, y) => rows[y]?.[x] ?? '#';
  return rows.map((row, y) => [...row].map((ch, x) => (ch === '~' && y > 6 && ((at(x, y - 1) === '#' && at(x, y + 1) === '#') || (at(x - 1, y) === '#' && at(x + 1, y) === '#')) ? '#' : ch)).join(''));
}

const emrys = crew('emrys'), bright = (c, k) => c.map((v) => v * k), cold = bright([0.25, 0.85, 1], 2.4), violet = bright([0.55, 0.4, 1], 2.8), pale = bright([0.8, 0.95, 1], 2);
const glow = (id, x, y, r, circuit, color = cold) => lamp(id, 'glow', x, y, { r: r * 1.8, color, circuit, on: false });
// The first lights stand alone. In the chimney they come one after another, and under the Sill they are a wall.
const strays = [[37, 73, 3, 'far1', violet], [46, 82, 3, 'far2'], [55, 86, 3, 'far3', pale], [45.5, 90, 3.5, 'far4', violet], [54, 93, 3, 'far4'], [47, 96, 3.5, 'far5'], [53.5, 99, 3.5, 'far5', pale], [44, 100, 3, 'far6', violet], [36, 99.5, 3, 'far6']];
const wall = Array.from({ length: 16 }, (_, i) => [3.5 + ((i * 5.3) % 11), 97.5 + i * 1.5, 5.5 + (i % 3) * 1.6, 'wall' + (i % 4), [cold, violet, pale][i % 3]]);

const lineAt = (key, id) => ({ when: 'zone:' + id, do: [['say', key]] });

export default {
  id: 'dive', deck: 4.5, name: 'The Dive', theme: 'trench', playAs: 'emrys',
  floorMass: 1, startMass: 1, unlock: [],
  ambient: [0.02, 0.04, 0.064], look: { dress: 0, haze: 2.2, sway: 0 },
  map: solidify(d.rows()), legend: {},
  waters: [{ id: 'ocean', x0: 0, y0: 2, x1: W, y1: H, level: 2.6 }],
  entities: [
    { type: 'spawn', x: 14, y: 8 },
    human('emrys', 'diver', 14, 9, { name: emrys.name, named: true, weapon: null, clear: [] }),
    { type: 'mover', id: 'stage', kind: 'stage', x: 14, y: 9.5, w: 4, h: 1, to: 'stagedown', speed: 0.95 },
    mark('stagedown', 14, 32.4), mark('v.wreck', 34, 51), mark('v.vents', 24, 74), mark('v.fall', 50, 92), mark('v.frame', 22, 98), mark('v.wall', 14, 101),
    zone('d100', 0, 20, W, 24), zone('d250', 20, 28, 30, 36), zone('d400', 1, 45, 60, 47), zone('wreckin', 30, 48, 41, 56), zone('d550', 24, 68, 32, 80), zone('strays', 33, 68, 42, 80),
    zone('dark', 42, 83, 60, 85), zone('fall2', 42, 87, 60, 89), zone('fall3', 42, 92, 60, 94), zone('fall4', 42, 97, 60, 99), zone('ledge', 40, 100, 60, 107), zone('near', 33, 98, 39, 107), zone('frame', 19, 98, 29, 107),
    // Human light: the ship above, his lamp, and nothing else.
    lamp('ship', 'flood', 14.5, 4.3, { aim: 1.57, cone: 0.42, r: 26, color: [0.7, 0.86, 1] }), lamp('blue1', 'glow', 34, 7, { r: 28, color: [0.14, 0.4, 0.66] }), lamp('blue2', 'glow', 48, 20, { r: 26, color: [0.08, 0.24, 0.46] }), lamp('blue3', 'glow', 26, 24, { r: 22, color: [0.08, 0.22, 0.42] }),
    lamp('blue4', 'glow', 50, 46, { r: 20, color: [0.05, 0.16, 0.3] }), lamp('blue5', 'glow', 12, 62, { r: 20, color: [0.03, 0.1, 0.2] }), lamp('smoke', 'glow', 13, 77, { r: 8, color: [1.6, 0.42, 0.12] }), lamp('smoke2', 'glow', 19.5, 78, { r: 6, color: [1.5, 0.36, 0.1] }),
    ...strays.map(([x, y, r, c, col], i) => glow('stray' + i, x, y, r, c, col)), ...wall.map(([x, y, r, c, col], i) => glow('many' + i, x, y, r, c, col)),
    glow('frame1', 25, 101.5, 6, 'frame'), glow('frame2', 23, 103, 4, 'frame', violet), glow('frame3', 27.4, 103, 4, 'frame', pale),
    device('touch', 'hook', 25, 103, 'HOOK THE LINE ON', [['flag', 'hooked']], { once: true, w: 3, h: 3 }),
    // Things that went down before him.
    deco('chain', 14, 8, 1, 6), deco('anchor', 24, 35, 3, 3), deco('rocks', 9, 34, 4, 2), deco('rocks', 36, 34, 3, 2), deco('buoy', 32, 34, 2, 2), deco('buckets', 19, 35), deco('bottles', 28.5, 34),
    deco('wreck', 35, 56, 15, 9), deco('porthole', 32, 52), deco('porthole', 39, 52), deco('telegraph', 37.5, 56, 1, 2), deco('net', 31, 48, 3, 3), deco('stain', 40, 53, 2, 2), deco('chair', 38.6, 56), deco('boots', 32.4, 56), deco('table', 34, 56, 2, 1),
    deco('vents', 13, 79, 4, 5), deco('vents', 19.5, 79, 3, 3), deco('bones', 29, 79, 8, 3), deco('rocks', 38, 79, 3, 2),
    deco('rocks', 52, 105, 5, 2), deco('rocks', 38, 105, 3, 2), deco('frame', 25, 105, 6, 5, { text: 'H-8' }), deco('growth', 25, 105, 7, 6), deco('growth', 31, 105, 3, 2), deco('colony', 8, 120, 14, 36, { z: -4 }),
  ],
  rules: [
    lineAt('dive.2', 'd100'),
    { when: 'zone:d250', do: [['say', 'dive.3'], ['camera', 'v.wreck', 0.8, 0.1]] },
    lineAt('dive.4', 'd400'),
    { when: 'zone:wreckin', do: [['music', 'dive.wreck']] },
    { when: 'zone:d550', do: [['say', 'dive.5'], ['wait', 3], ['on', 'far1']] },
    { when: 'zone:strays', do: [['on', 'far1'], ['music', 'dive.lights']] },
    // The lamp goes. What is left is theirs.
    { when: 'zone:dark', do: [['off', 'emrys'], ['wait', 0.25], ['on', 'emrys'], ['wait', 0.5], ['off', 'emrys'], ['wait', 0.12], ['on', 'emrys'], ['wait', 0.2], ['off', 'emrys'], ['music', 'dive.dark'], ['wait', 1.4], ['on', 'far2'], ['wait', 0.9], ['on', 'far3']] },
    { when: 'zone:fall2', do: [['on', 'far2'], ['on', 'far3'], ['wait', 0.6], ['on', 'far4']] },
    { when: 'zone:fall3', do: [['on', 'far4'], ['wait', 0.5], ['on', 'far5']] },
    { when: 'zone:fall4', do: [['on', 'far5'], ['wait', 1], ['on', 'far6']] },
    { when: 'zone:ledge', do: [['on', 'far6'], ['say', 'dive.6'], ['objective', 'obj.dive.frame']] },
    { when: 'zone:near', do: [['on', 'frame'], ['say', 'dive.7']] },
    // It moves, and then there is no end of it.
    { when: 'zone:frame', do: [['say', 'dive.8'], ['music', 'dive.wall'], ['wait', 2.5], ['camera', 'v.wall', 0.62, 9], ['on', 'wall0'], ['wait', 1.1], ['on', 'wall1'], ['wait', 1], ['on', 'wall2'], ['wait', 0.9], ['on', 'wall3'], ['wait', 5], ['say', 'dive.9'], ['objective', 'obj.dive.hook']] },
    { when: 'flag:hooked', do: [
      ['say', 'dive.10'], ['wait', 10], ['camera', 'v.frame', 0.85, 24], ['music', 'dive.winch'], ['shake', 0.3], ['wait', 1], ['say', 'dive.11'], ['wait', 5], ['shake', 0.5], ['wait', 4], ['shake', 0.7], ['off', 'far6'], ['wait', 3], ['say', 'dive.12'], ['shake', 1],
      ['off', 'wall3'], ['wait', 0.5], ['off', 'wall2'], ['wait', 0.4], ['off', 'wall1'], ['off', 'far5'], ['wait', 0.4], ['off', 'wall0'], ['wait', 3], ['off', 'frame'], ['wait', 4], ['say', 'dive.after'], ['wait', 7], ['exit', 'weather'],
    ] },
  ],
  start: [['scene', 'title.dive'], ['objective', 'obj.dive.down'], ['music', 'dive'], ['wait', 3], ['say', 'dive.1'], ['toggle', 'stage']],
};
