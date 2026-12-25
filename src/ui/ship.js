// M.V. Perpetua, cut open along her length and drawn in one line weight, like the plan on a wheelhouse wall.
// Where each deck lies: [x, y, w, h] on a 1000 by 380 sheet. The Dive hangs below her on its wire.
export const PLACES = {
  tank: [404, 206, 116, 42], quarters: [540, 192, 236, 44], engine: [116, 236, 196, 62], hold: [566, 244, 300, 56],
  dive: [446, 336, 30, 36], weather: [196, 160, 410, 28], bridge: [642, 66, 118, 98], hands: [412, 256, 100, 62],
};
export const HULL = 'M58 188 L58 214 Q62 300 128 318 L846 318 Q912 300 962 156 L878 170 L800 188 Z';
const LINES = [
  'M640 188V92l14-28h104l12 28v96', 'M632 92h152M654 64h104M668 74h76v14h-76zM640 124h130M640 156h130', // tower, bridge windows
  'M700 64V18M684 30h32M690 42h20', // mast
  'M544 188v-56l8-10h40l8 10v56M552 122l-4-18M592 122l4-18', // funnel
  'M88 188l18-108h34l18 108M100 116h50M106 80l-32-10', // A-frame at the stern
  'M322 188v-70M310 118h26M322 118l132-62M322 134l132-78M454 56v36', // deck crane over the moon pool
  'M412 318v-62h100v62', // moon pool
  'M58 214h354M512 238h370M128 236h284M512 188v130M330 214v104M548 238v80', // floors and bulkheads
  'M150 250h34v36h-34zM196 250h34v36h-34zM242 250h34v36h-34zM120 298h206', // cylinders
  'M600 262h44v38h-44zM650 276h44v24h-44zM700 262h44v38h-44zM780 276h44v24h-44z', // containers
  'M800 188l70-18M812 176v10M834 170v10M856 165v9', // forecastle rail
];

// `at` is the deck to light up, `known` the ones the player has seen, `ours` the ones already taken.
export function shipPlan({ at = null, known = null, ours = [], labels = null } = {}) {
  const rooms = Object.entries(PLACES).map(([id, [x, y, w, h]]) => {
    const cls = [id === at && 'at', ours.includes(id) && 'ours', known && !known.includes(id) && 'unknown'].filter(Boolean).join(' ');
    if (id === 'dive') return `<g class="room ${cls}" data-deck="dive"><path d="M462 318v18M446 372q0-36 16-36t16 36z"/></g>`;
    return `<rect class="room ${cls}" data-deck="${id}" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>`;
  }).join('');
  const names = labels ? Object.entries(labels).map(([id, name]) => { const p = PLACES[id]; return p ? `<text x="${p[0] + p[2] / 2}" y="${p[1] + p[3] / 2 + 4}" text-anchor="middle">${name}</text>` : ''; }).join('') : '';
  const marks = [-2, -1, 0, 1, 2, 3].map((i) => `<path d="M930 ${238 + i * 16}h${i % 2 ? 6 : 10}"/>`).join('');
  return `<svg class="ship" viewBox="40 0 940 380" role="img" aria-label="Side view of the ship"><path class="water" d="M0 226q25-7 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0"/><path class="hull" d="${HULL}"/>${rooms}<path class="ink" d="${LINES.join('')}"/><g class="ink">${marks}</g>${names}</svg>`;
}
