// Small staged scenes for tools/actors.mjs. Each: level, setup(sim), input(t, sim), at (seconds to photograph), zoom.
const room = (w, h, put = {}) => { const m = Array.from({ length: h }, (_, r) => [...(r === 0 || r === h - 1 ? '#'.repeat(w) : '#' + '.'.repeat(w - 2) + '#')]); for (const [k, ch] of Object.entries(put)) { const [c, r] = k.split(',').map(Number); m[r][c] = ch; } return m.map((r) => r.join('')); };
const legend = { S: { type: 'spawn' }, L: { type: 'lamp', kind: 'tube' }, W: { type: 'lamp', kind: 'bulb' }, F: { type: 'lamp', kind: 'flood', aim: 1.57 } };
const stage = (mass, extra = {}) => ({ startMass: mass, look: { dress: 0 }, legend: { ...legend, ...extra.legend }, map: extra.map || room(30, 12, { '15,6': 'S', '8,1': 'L', '22,1': 'L', ...extra.put }), ...extra.level });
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
  props: { level: stage(1, { map: room(24, 12, { '2,2': 'S', '7,7': 'W', '16,7': 'L' }) }), at: [1.5], setup: (s) => ['crate', 'barrel', 'fuel', 'chair', 'pot', 'tray', 'toolbox', 'extinguisher', 'gascan', 'bucket', 'anchor', 'fish', 'bag', 'bottle', 'monitor', 'gun'].forEach((kind, i) => s.add({ type: 'prop', kind, id: 'q' + i, x: 6.6 + (i % 8) * 1.45, y: i < 8 ? 9.7 : 11, bottom: i < 8 ? 9.7 : 11, w: 1, h: 1 })), tick: (s) => s.props.forEach((p, i) => { p.x = 6.6 + (i % 8) * 1.45; p.y = (i < 8 ? 9 : 11) - p.h / 2; }), look: () => ({ x: 11.7, y: 9.4, zoom: 2.3 }) },
  boom: { level: stage(4, { put: { '21,10': 'P', '19,10': 'G', '24,10': 'A' }, legend: { P: { type: 'prop', kind: 'fuel' }, G: { type: 'human', kind: 'guard' }, A: { type: 'human', kind: 'hand' } } }), at: [0.6, 0.7, 0.9, 1.5], quiet: 1, tick: (s, t) => { if (t > 0.55 && !s.props[0].broken) { s.props[0].broken = true; s.emit('explode', 21.5, 10, { r: 3.6 }); s.emit('smash', 21.5, 10, { kind: 'fuel' }); } }, look: () => ({ x: 20, y: 8.2, zoom: 1.7 }) },
  signs: lineup(['stand', 'walk', 'aim'], 2.2, ['hand', 'tech', 'guard'], 1.8, { each: (h, i, t) => { h.mood = ['uneasy', 'uneasy', 'alarmed'][i]; h.state = i === 1 ? 'investigate' : 'idle'; h.alert = i === 2 ? 1 : 0.25; h.fear = i === 0 ? 0.5 : 0.1; } }),
  hosts: lineup(['stand'], 2.6, ['hand', 'guard', 'officer', 'cook'], 1.4, { each: (h, i) => { h.host = i % 2 === 1; } }),
  grab: { level: stage(5, { put: { '19,10': 'A' }, legend: { A: { type: 'human', kind: 'hand', face: -1 } } }), at: [0.45, 0.8, 1.2], input: (t, s) => ({ grab: t > 0.1, ax: t < 0.3 ? s.humans[0].x : 19 + Math.sin(t * 5), ay: t < 0.3 ? s.humans[0].y - 1 : 5 }), look: () => ({ x: 17, y: 7, zoom: 2 }) },
  eat: { level: stage(5, { put: { '18,10': 'A' }, legend: { A: { type: 'human', kind: 'cook', face: -1 } } }), at: [0.8, 1.0, 1.2, 1.45, 1.8], input: (t, s) => ({ grab: t > 0.1, ax: t < 0.4 ? s.humans[0].x : s.creature.x + 0.3, ay: t < 0.4 ? s.humans[0].y - 1 : s.creature.y }), look: center(2.4) },
  thread: { level: stage(5, { put: { '20,10': 'A' }, legend: { A: { type: 'human', kind: 'guard', face: 1 } } }), at: [0.35, 0.6, 1.6], input: (t, s) => ({ thread: t > 0.1 && t < 0.9, ax: 20.5, ay: 9.6 }), look: () => ({ x: 17.8, y: 7.5, zoom: 2 }) },
  dive: { level: stage(1, { put: { '20,10': 'E', '12,6': 'V' }, legend: { E: { type: 'human', kind: 'diver', face: -1 }, V: { type: 'rov' } }, level: { waters: [{ id: 'w', x0: 1, y0: 2, x1: 29, y1: 11, level: 2 }] } }), at: [1.5], setup: (s) => { s.humans[0].lampOn = true; s.humans[0].diver = true; }, tick: (s) => { const r = s.rovs[0]; if (r) { r.x = 13; r.y = 6; r.lampOn = true; r.aim = 0.3; } }, look: () => ({ x: 17, y: 6.5, zoom: 1.7 }) },
  hurt: { level: stage(6), at: [0.55, 0.7, 1.0], tick: (s, t) => { if (Math.abs(t - 0.5) < 0.008) { s.creature.hurt = 1; s.emit('hurt', s.creature.x, s.creature.y, { amount: 1, kind: 'bullet' }); s.emit('light_lose', s.creature.x, s.creature.y); s.pickups.push({ id: 'w', kind: 'wisp', x: s.creature.x, y: s.creature.y, vx: 5, vy: -4, ttl: 6, value: 1 }); } }, look: center(2.2) },
  death: { level: stage(6), at: [0.6, 1.0, 1.5], tick: (s, t) => { if (t > 0.5 && s.creature.alive) { s.creature.alive = false; s.status = 'dead'; s.deadFor = 0; s.emit('death', s.creature.x, s.creature.y); } }, look: center(2.2) },
  dim: { level: stage(6), at: [1.2], input: (t) => ({ dim: t > 0.3 }), look: center(2.4) },
  surge: { level: stage(6), at: [0.42, 0.55], input: (t) => ({ mx: 1, surge: t > 0.35 && t < 0.5 }), look: center(2) },
  duct: { level: stage(3, { map: ['##############################', ...Array(5).fill('##############################'), '#######,,,,,,,,,,,,,S,########', '##############################', '##############################', '##############################'], legend: { S: { type: 'spawn', under: ',' } } }), at: [0.7], input: () => ({ mx: -1 }), look: center(2.2) },
  water: { level: stage(6, { level: { waters: [{ id: 'w', x0: 1, y0: 3, x1: 29, y1: 11, level: 3 }] } }), at: [1.0, 2.2], input: (t) => (t < 1.2 ? { mx: 1, my: -0.2 } : {}), look: center(2) },
  up: { level: stage(8, { map: room(14, 26, { '6,24': 'S', '3,6': 'L', '10,16': 'W' }) }), at: [0.9], input: () => ({ my: -1 }), look: center(1.8) },
  left12: { level: stage(12), at: [0.8], input: () => ({ mx: -1 }), look: center(1.6) },
  fire: { level: stage(4, { put: { '22,10': 'B', '9,9': 'Z', '12,3': 'Y' }, legend: { B: { type: 'human', kind: 'burner', face: -1 }, Z: { type: 'steam', dir: 'up', len: 4, on: 9, off: 0 }, Y: { type: 'flame', dir: 'right', len: 4, on: 9, off: 0 } } }), at: [1.0], tick: (s, t) => { const h = s.humans[0]; h.pose = 'shoot'; h.aim = Math.PI - 0.1; h.stun = 0; if (Math.round(t * 60) % 3 === 0) s.emit('flame_on', h.x - 0.7, h.y - 1.25, { a: h.aim, len: 3.4 }); }, look: () => ({ x: 15.5, y: 7, zoom: 1.4 }) },
  rest1: rest(1, 3.2), rest3: rest(3, 3), rest6: rest(6, 2.6), rest12: rest(12, 2.2), wide3: rest(3, 1), wide12: rest(12, 1),
  dark6: rest(6, 2.6, { map: room(30, 12, { '15,6': 'S' }) }), bright6: rest(6, 2.6, { put: { '13,3': 'L', '17,3': 'W' } }),
  right: { level: stage(6), at: [0.75], input: () => ({ mx: 1 }), look: center(2.2) },
};
