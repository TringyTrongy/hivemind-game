// Small staged scenes for tools/actors.mjs. Each: level, setup(sim), input(t, sim), at (seconds to photograph), zoom.
const room = (w, h, put = {}) => { const m = Array.from({ length: h }, (_, r) => [...(r === 0 || r === h - 1 ? '#'.repeat(w) : '#' + '.'.repeat(w - 2) + '#')]); for (const [k, ch] of Object.entries(put)) { const [c, r] = k.split(',').map(Number); m[r][c] = ch; } return m.map((r) => r.join('')); };
const legend = { S: { type: 'spawn' }, L: { type: 'lamp', kind: 'tube' }, W: { type: 'lamp', kind: 'bulb' }, F: { type: 'lamp', kind: 'flood', aim: 1.57 } };
const stage = (mass, extra = {}) => ({ startMass: mass, legend: { ...legend, ...extra.legend }, map: extra.map || room(30, 12, { '15,6': 'S', '8,1': 'L', '22,1': 'L', ...extra.put }), ...extra.level });
const center = (zoom) => (s) => ({ x: s.creature.x, y: s.creature.y, zoom });
const rest = (mass, zoom, more) => ({ level: stage(mass, more), at: [1.6], look: center(zoom) });

// A line-up: everybody in a row, with a pose forced on them.
const KINDS = ['hand', 'cook', 'tech', 'operator', 'officer', 'guard', 'burner', 'captain', 'suit', 'diver'];
const lineup = (poses, zoom = 1.55, kinds = KINDS, step = 1.75, more = {}) => ({
  level: stage(1, { map: room(24, 12, { '3,2': 'S', '7,5': 'W', '17,5': 'L', '12,4': 'W' }) }), at: more.at || [1.2],
  setup: (s) => { const n = Math.max(kinds.length, poses.length); for (let i = 0; i < n; i++) s.add({ type: 'human', kind: kinds[i % kinds.length], id: 'p' + i + (more.salt || ''), x: 12 + (i - (n - 1) / 2) * step, y: 11, bottom: 11, w: 1, h: 1, face: i % 2 ? -1 : 1 }); },
  tick: (s, t) => s.humans.forEach((h, i) => { h.pose = poses[i % poses.length]; h.y = 11; h.x = 12 + (i - (s.humans.length - 1) / 2) * step; h.phase = t * (h.pose === 'run' ? 11 : 6.5) + i; h.vx = h.pose === 'run' ? 5 * h.face : h.pose === 'walk' ? 2 * h.face : 0; h.alive = h.pose !== 'dead'; h.stun = h.pose === 'fall' ? 0.8 : 0; h.host = false; more.each?.(h, i, t, s); }),
  look: () => ({ x: 12, y: 11 - 1.6 * (1.55 / zoom) - 0.2, zoom }),
});
const POSES = ['stand', 'walk', 'run', 'climb', 'aim', 'work', 'sit', 'sleep', 'cower', 'fall', 'dead', 'dazed', 'swim', 'talk', 'scream', 'held'];

export const SCENES = {
  crew: lineup(['stand'], 1.45), crewA: lineup(['stand'], 3.0, KINDS.slice(0, 5), 1.3), crewB: lineup(['stand'], 3.0, KINDS.slice(5), 1.3), crewWide: lineup(['stand'], 1),
  posesA: lineup(POSES.slice(0, 8), 2.0, ['hand', 'guard', 'tech', 'hand', 'guard', 'cook'], 1.45), posesB: lineup(POSES.slice(8), 2.0, ['hand', 'tech', 'officer', 'operator'], 1.45), hands: lineup(Array(12).fill('stand'), 1.8, ['hand', 'hand', 'cook', 'tech'], 1.0, { salt: 'q' }),
  rest1: rest(1, 3.2), rest3: rest(3, 3), rest6: rest(6, 2.6), rest12: rest(12, 2.2), wide3: rest(3, 1), wide12: rest(12, 1),
  dark6: rest(6, 2.6, { map: room(30, 12, { '15,6': 'S' }) }), bright6: rest(6, 2.6, { put: { '13,3': 'L', '17,3': 'W' } }),
  right: { level: stage(6), at: [0.75], input: () => ({ mx: 1 }), look: center(2.2) },
};
