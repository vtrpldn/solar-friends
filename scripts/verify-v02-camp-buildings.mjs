// The first-camp buildings: table canopy, camp kitchen and food safe.
import assert from 'node:assert/strict';
import {village, advance, advanceUntil, DAY} from './fixtures.mjs';
import {PROJECTS, PROCESSES, save, restoreWithReason} from '../web/v02/weekend/simulation.js';
import {inBuildCategory, isBuildOption} from '../web/v02/weekend/build-categories.js';
import {ensureFoodStorage} from '../web/v02/weekend/food-storage.js';
import {FOOD_SAFE} from '../web/v02/weekend/camp-buildings.js';

// Catalogue: all three are offered at camp, with the fire circle and wash station.
for (const key of ['table-canopy', 'camp-kitchen', 'food-safe', 'fire-circle', 'wash-station']) {
  assert(PROJECTS[key], `${key} is a project`);
  assert(isBuildOption(key, PROJECTS[key]) && inBuildCategory(key, PROJECTS[key], 'Camp essentials'), `${key} is a camp essential`);
}
assert.equal(PROJECTS['table-canopy'].kind, 'rain-shelter', 'a canopy is rain cover');
assert.deepEqual(PROJECTS['table-canopy'].materials, {wood: 6, tarp: 1, hardware: 1});
assert(!Object.values(PROCESSES).some(r => r.kind === 'camp-kitchen' && (r.preservedDays || r.installation)), 'a camp stove neither dries provisions nor takes cold storage');
const roundTrip = s => { const r = restoreWithReason(save(s)); assert(r.state, `save reloads: ${r.reason}`); };

// Camp kitchen: crops nobody could eat become meals, on firewood, without a kitchen.
{
  const {s, sites: [kitchen]} = village({zero: true, food: {corn: 8, food: 30}, wood: 10, time: 600, emergencyFood: false, buildings: ['camp-kitchen']});
  advanceUntil(s, () => s.materials.meals >= 4, {seconds: DAY, message: 'residents cook corn on the camp stove'});
  assert(s.materials.corn <= 4, 'the corn went into the pot');
  assert(s.wood < 10, 'cooking burned firewood');
  advanceUntil(s, () => s.people.some(r => r.needTask?.kind === 'hunger'), {seconds: DAY, message: 'someone gets hungry'});
  const eater = s.people.find(r => r.needTask?.kind === 'hunger');
  assert.equal(eater.needTask.label, 'Eating by the camp kitchen');
  assert(Math.hypot(eater.needTask.target.x - kitchen.x, eater.needTask.target.z - kitchen.z) <= 4, 'meals are eaten at the kitchen, not at the supply pile');
  roundTrip(s);
}

// Food safe: the same food lasts longer, by the authored rate, and only up to its volume.
{
  const expiry = buildings => {
    const {s} = village({zero: true, food: {food: 10}, emergencyFood: false, buildings});
    for (const r of s.people) r.needs.hunger = 100;
    const before = ensureFoodStorage(s).lots.food[0].expires;
    advance(s, {seconds: 200});
    return {s, gained: ensureFoodStorage(s).lots.food[0].expires - before};
  };
  const plain = expiry([]), safe = expiry(['food-safe']);
  assert.equal(plain.gained, 0, 'without a safe food ages in real time');
  assert(Math.abs(safe.gained - 200 * (1 - FOOD_SAFE.agingRate)) < 1, `a safe slows ageing (gained ${safe.gained})`);
  const {s: crowded} = village({zero: true, food: {food: 4000}, emergencyFood: false, buildings: ['food-safe']});
  const lot = ensureFoodStorage(crowded).lots.food[0], start = lot.expires;
  advance(crowded, {seconds: 100});
  const gain = ensureFoodStorage(crowded).lots.food[0].expires - start;
  assert(gain > 0 && gain < 100 * (1 - FOOD_SAFE.agingRate) / 2, `a safe holds 60 litres, not the whole store (gained ${gain})`);
  roundTrip(safe.s);
}

// Table canopy: in rain, free residents go and sit or read under it.
{
  const {s, sites: [canopy]} = village({buildings: ['table-canopy']});
  const under = r => r.downtime?.site === canopy.id && r.downtime.arrived;
  advanceUntil(s, () => s.rain && s.people.some(under), {seconds: 6 * DAY, message: 'a resident sits out rain under the canopy'});
  assert.match(s.people.find(under).downtime.label, /under the canopy/);
  advanceUntil(s, () => s.people.some(r => r.needTask?.label === 'Eating at the table canopy'), {seconds: 2 * DAY, message: 'a meal is eaten at the canopy'});
  roundTrip(s);
}
console.log('PASS camp buildings: canopy cover and meals, camp-stove cooking on firewood, food safe slows spoilage within its volume');
