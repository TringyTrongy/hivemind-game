// Small staged scenes for tools/actors.mjs. Each: level, setup(sim), input(t, sim), at (seconds to photograph), zoom.
const room = (w, h, put = {}) => { const m = Array.from({ length: h }, (_, r) => [...(r === 0 || r === h - 1 ? '#'.repeat(w) : '#' + '.'.repeat(w - 2) + '#')]); for (const [k, ch] of Object.entries(put)) { const [c, r] = k.split(',').map(Number); m[r][c] = ch; } return m.map((r) => r.join('')); };
const legend = { S: { type: 'spawn' }, L: { type: 'lamp', kind: 'tube' }, W: { type: 'lamp', kind: 'bulb' }, F: { type: 'lamp', kind: 'flood', aim: 1.57 } };
const stage = (mass, extra = {}) => ({ startMass: mass, legend: { ...legend, ...extra.legend }, map: extra.map || room(30, 12, { '15,6': 'S', '8,1': 'L', '22,1': 'L', ...extra.put }), ...extra.level });
const center = (zoom) => (s) => ({ x: s.creature.x, y: s.creature.y, zoom });
const rest = (mass, zoom, more) => ({ level: stage(mass, more), at: [1.6], look: center(zoom) });

export const SCENES = {
  rest1: rest(1, 3.2), rest3: rest(3, 3), rest6: rest(6, 2.6), rest12: rest(12, 2.2), wide3: rest(3, 1), wide12: rest(12, 1),
  dark6: rest(6, 2.6, { map: room(30, 12, { '15,6': 'S' }) }), bright6: rest(6, 2.6, { put: { '13,3': 'L', '17,3': 'W' } }),
  right: { level: stage(6), at: [0.75], input: () => ({ mx: 1 }), look: center(2.2) },
};
