import { CREW } from '../story/crew.js';

// A named member of the crew, standing with the feet at (x, y). Kind, clearance and weapon come from the crew list.
export function cast(id, x, y, more = {}) {
  const { name, kind, clear, weapon, job } = CREW.find((p) => p.id === id);
  const own = Object.fromEntries(Object.entries({ clear, weapon, job }).filter(([, v]) => v !== undefined));
  return { type: 'human', id, name, kind, x, y, named: true, voice: `taken.${id}`, ...own, ...more };
}
