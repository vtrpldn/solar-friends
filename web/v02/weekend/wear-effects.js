import {ensureFoodStorage, FOOD_DAYS} from './food-storage.js';
import {tendedProjects} from './wild-land.js';

// Roofs. Below half condition, rain comes through: people inside sleep worse and food on the
// shelves goes off faster. Nothing leaks on a dry day.
export const LEAKS_BELOW = 50;
const ROOFED = new Set(['home', 'shed', 'warehouse', 'kitchen']);
export function leak(s, p, defs) {
  if (!s.rain || s.mode === 'sandbox' || !p || p.condition === undefined || p.condition >= LEAKS_BELOW || !ROOFED.has(defs[p.key].kind)) return 0;
  return (LEAKS_BELOW - p.condition) / LEAKS_BELOW;
}
export function leakRest(s, r, defs) {
  return s.rain && r.restSite ? 1 - .4 * leak(s, s.projects.find(p => p.id === r.restSite), defs) : 1;
}
export function leakStoredFood(s, dt, defs) {
  if (!s.rain || s.mode === 'sandbox') return;
  const wet = new Map();
  for (const p of tendedProjects(s, defs)) {
    const amount = leak(s, p, defs);
    if (amount) wet.set(p.id, amount);
  }
  if (!wet.size) return;
  const {lots} = ensureFoodStorage(s);
  for (const id of Object.keys(FOOD_DAYS)) {
    let moved = false;
    for (const lot of lots[id]) if (wet.has(lot.site)) { lot.expires -= dt * wet.get(lot.site); moved = true; }
    if (moved) lots[id].sort((a, b) => a.expires - b.expires);
  }
}
