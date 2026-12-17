// The first-camp buildings: table canopy, camp kitchen and food safe.
import assert from 'node:assert/strict';
import {village, advance, advanceUntil, DAY} from './fixtures.mjs';
import {PROJECTS, PROCESSES, save, restoreWithReason} from '../web/v02/weekend/simulation.js';
import {inBuildCategory, isBuildOption} from '../web/v02/weekend/build-categories.js';
import {ensureFoodStorage,deliverToStore} from '../web/v02/weekend/food-storage.js';
import {FOOD_SAFE,shadeStoredFood} from '../web/v02/weekend/camp-buildings.js';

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
  const {s, sites: [kitchen]} = village({zero: true, food: {corn: 8, food: 30}, wood: 10, materials: {logs: 2}, time: 600, emergencyFood: false, buildings: ['camp-kitchen']});
  advanceUntil(s, () => s.materials.meals >= 4, {seconds: DAY, message: 'residents cook corn on the camp stove'});
  assert(s.materials.corn <= 4, 'the corn went into the pot');
  // Gatherers can deliver fresh logs before the meal reaches the shelf.
  assert(s.operations.some(o=>o.done && o.recipe==='camp_cook_corn' && o.input.logs===1));
  assert(s.materialLedger.entries.some(e=>e.id==='logs' && e.reason==='production input' && e.quantity===-1),
    'cooking burned raw firewood');
  assert.equal(s.wood, 10, 'camp stoves leave construction timber alone');
  advanceUntil(s, () => s.people.some(r => r.needTask?.kind === 'hunger'), {seconds: DAY, message: 'someone gets hungry'});
  const eater = s.people.find(r => r.needTask?.kind === 'hunger');
  assert.equal(eater.needTask.label, 'Eating by the camp kitchen');
  assert(Math.hypot(eater.needTask.target.x - kitchen.x, eater.needTask.target.z - kitchen.z) <= 4, 'meals are eaten at the kitchen, not at the supply pile');
  roundTrip(s);
}

// Food safe: the same food lasts longer, by the authored rate, and only up to its volume.
{
  const {s,sites:[safe]}=village({zero:true,food:{milk:10},emergencyFood:false,buildings:['food-safe']});
  const expiry=ensureFoodStorage(s).lots.milk[0].expires;
  advanceUntil(s,()=>s.people.some(r=>r.stockRun?.picked&&r.stockRun.id==='milk'),{seconds:200});
  const job=s.people.find(r=>r.stockRun?.picked).stockRun;
  assert.equal(job.lots[0].expires,expiry,'the safe does not cool food waiting at receiving or on the way');
  advanceUntil(s,()=>safe.stores?.milk===10,{seconds:150});
  const lot=ensureFoodStorage(s).lots.milk[0];
  assert.equal(lot.site,safe.id);
  const before=lot.expires;
  shadeStoredFood(s,100);
  assert(Math.abs(lot.expires-before-100*(1-FOOD_SAFE.agingRate))<1e-6,'delivered milk ages at the safe rate');
  roundTrip(s);
  // Thirty kilograms of greens need 120 litres. Only half will fit.
  const {s:crowded,sites:[larder]}=village({zero:true,buildings:['food-safe']});
  deliverToStore(crowded,larder,PROJECTS,'greens',30);
  const batch=crowded.foodStorage.lots.greens[0],start=batch.expires;
  shadeStoredFood(crowded,100);
  assert(Math.abs(batch.expires-start-50*(1-FOOD_SAFE.agingRate))<1e-6,'the volume of the safe limits the benefit');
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
