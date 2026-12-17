import {nodeIndex} from './wild-land.js';
import {materialMeasure} from './material-measures.js';
import {ensureFoodStorage,FOOD_DAYS} from './food-storage.js';

// Camp structures built from the supplies in the cars, before any permanent building.
export const CAMP_BUILDINGS = {
  'table-canopy': {
    materials: {wood: 6, tarp: 1, hardware: 1},
    description: 'A tarp fly on poles over a camp table, with the lantern hung from the ridge. Somewhere dry to sit, read, talk and eat when it rains. It is a roof, not a place to sleep.',
  },
  'camp-kitchen': {
    materials: {wood: 8, roofing: 2, earth: 4, stone: 2, hardware: 1},
    description: 'A clay wood stove and a prep bench under a lean-to. Residents cook harvested crops into fresh meals here, four at a time, burning one unit of raw wood per pot. Gather fallen branches for fuel. Residents eat beside the stove. No power or plumbing. It cannot dry provisions or keep food cold.',
  },
  'food-safe': {
    materials: {wood: 6, hardware: 1},
    description: 'A shaded, screened larder on legs with a clay-pot cooler. Keeps the 60 litres of fresh food that would spoil soonest out of the heat, so it lasts about half as long again. No power needed.',
  },
};

// Authored estimates, not food-safety guidance.
import {FOOD_SAFE} from './food-preservation.js';
export {FOOD_SAFE};
export function foodSafeStatus(s, nodes) {
  nodes ??= s.infrastructure?.nodes ? nodeIndex(s.infrastructure).live : [];
  let installed = 0;
  for (const n of nodes) if (n.kind === 'food-safe' && n.enabled !== false) installed++;
  return {installed, capacity: installed * FOOD_SAFE.litres};
}
// Runs after cooling: the safe takes the soonest-expiring food the cold store
// did not. A batch that only partly fits gains in proportion, so batches are
// never split and saves do not grow.
export function shadeStoredFood(s, dt, nodes) {
  if (s.mode === 'sandbox') return;
  nodes ??= s.infrastructure?.nodes ? nodeIndex(s.infrastructure).live : [];
  const room = new Map();
  for (const n of nodes) if (n.kind === 'food-safe' && n.enabled !== false) room.set(n.id, FOOD_SAFE.litres);
  if (!room.size) return;
  const f = ensureFoodStorage(s), candidates = [];
  for (const id of Object.keys(FOOD_DAYS)) for (const lot of f.lots[id])
    if (lot.site && room.has(lot.site) && !lot.preserved && !lot.chilled && lot.expires > s.time - dt) candidates.push({id, lot});
  candidates.sort((a, b) => a.lot.expires - b.lot.expires || a.id.localeCompare(b.id));
  for (const {id, lot} of candidates) {
    const left = room.get(lot.site);
    if (left <= 0) continue;
    const litres = lot.n * materialMeasure(id).m3 * 1000, share = Math.min(1, left / litres);
    room.set(lot.site, left - litres * share);
    lot.expires += dt * (1 - FOOD_SAFE.agingRate) * share;
  }
  for (const id of Object.keys(FOOD_DAYS)) f.lots[id].sort((a, b) => a.expires - b.expires);
}
export function foodSafeText(s) {
  const {installed, capacity} = foodSafeStatus(s);
  return installed ? `${installed} food safe${installed === 1 ? '' : 's'} keep${installed === 1 ? 's' : ''} up to ${capacity} L of fresh food at two-thirds ageing speed once delivered to the safe.` : '';
}
