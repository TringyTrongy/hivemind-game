import { DT } from '../config.js';

// The rampage. Three meals in quick succession, or a meal with no room left for another light, and for a few seconds
// the body is faster, eats faster, reaches further, does not stop for people, and the lamps around it turn cold.
const WITHIN = 14, MEALS = 3, LASTS = 8, MORE = 4, MOST = 16;
const CHILLS = 7;          // lamps this near turn cold; the big arc lamps do not care
export const FEAST = { speed: 1.25, eat: 0.5, reach: 2 };

export const feasting = (cr) => cr.feast > 0;

export function countMeal(sim, cr, full) {
  cr.meals = [...(cr.meals || []).filter((t) => sim.t - t < WITHIN), sim.t];
  const was = cr.feast || 0;
  let now = full ? was + MORE : was;
  if (cr.meals.length >= MEALS) now = Math.max(now, LASTS);
  if (now <= was) return;
  cr.feast = Math.min(MOST, now);
  sim.emit('feast', cr.x, cr.y, { start: !was, time: cr.feast, who: sim.stats.names.slice(-3) });
}

export function stepFeast(sim, cr) {
  if (!feasting(cr)) return;
  cr.feast = cr.alive ? Math.max(0, cr.feast - DT) : 0;
  for (const l of sim.lamps) if (l.kind !== 'arc' && !l.broken && l.taken < 1 && Math.hypot(l.x - cr.x, l.y - cr.y) < CHILLS) l.taken = Math.min(1, l.taken + DT * 1.5);
  if (!feasting(cr)) sim.emit('feast_end', cr.x, cr.y);
}
