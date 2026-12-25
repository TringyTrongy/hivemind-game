// Moments a player waits for. For ['wait', cue, seconds] in a walkthrough.

// Somebody looks the other way (face -1 left, 1 right) while between x0 and x1; or is no trouble any more.
export const turned = (id, face, x0 = -Infinity, x1 = Infinity) => (sim) => { const h = sim.byId(id); return !h || !h.alive || h.gone || (h.face === face && h.x > x0 && h.x < x1); };
// Nobody armed is hunting any more.
export const quiet = (sim) => sim.humans.every((h) => !h.alive || h.gone || h.host || !['attack', 'investigate', 'search'].includes(h.state));
