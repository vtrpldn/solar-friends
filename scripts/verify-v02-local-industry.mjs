import { applyLocalFinishes } from '../web/v02/library/local-finishes.js';
import { functionalHome } from '../web/v02/library/functional-homes.js';
import assert from 'node:assert/strict';
import { village, advanceUntil, DAY } from './fixtures.mjs';
import {
  enableFastNavigation,
  MATERIALS,
  PROJECTS,
  PROCESSES,
  save,
  restoreWithReason,
  planMaterials,
  queueProduction,
  requiredLoads,
  storedMaterials,
  storageCapacity,
  plan,
  placementError,
} from '../web/v02/weekend/simulation.js';
import { industryStock, localProcesses } from '../web/v02/library/local-industry.js';
import { createBrazilianFacility } from '../web/v02/library/brazilian-models.js';
import { INDUSTRY } from '../web/v02/library/industry-defs.js';
import { recipeBalance } from '../web/v02/weekend/production-accounting.js';
import { productionLoad } from '../web/v02/weekend/production-hauling.js';
import { biologicalStep } from '../web/v02/weekend/biological-production.js';
import { regionalDesign, forecastBill } from '../web/v02/weekend/production-plan.js';

function reload(s) {
  const { state, reason } = restoreWithReason(save(s));
  assert(state, reason);
  enableFastNavigation(state);
  return state;
}
for (const id of Object.keys(INDUSTRY)) {
  for (let stage = 0; stage < 3; stage++) assert(createBrazilianFacility(id, stage).children.length);
  assert(PROJECTS[id]);
}
for (const id of Object.keys(industryStock)) {
  assert(MATERIALS[id]);
  assert.equal(productionLoad({ [id]: 1 })[id], 1, id);
}
for (const [id, r] of Object.entries(localProcesses)) {
  assert(PROJECTS[r.kind]);
  assert(recipeBalance(id, r).lossKg >= 0, id);
}
const {
  s,
  sites: [yard],
} = village({ buildings: ['adobe-yard'], materials: { wet_adobe: 6 } });
s.industry = {
  key: 'home-family',
  design: regionalDesign('caatinga'),
  active: false,
  route: 'local',
  orders: { sun_adobe: { target: 6, season: 'Summer', mode: 'stock' } },
};
const bill = planMaterials(s, 'home-family');
assert(bill.adobe_bricks && !bill.walls);
const f = forecastBill(s, bill, PROJECTS, PROCESSES);
assert(f.steps.sun_adobe && f.steps.mould && f.steps.fibres && f.water > 0);
advanceUntil(s, () => s.operations?.some((o) => o.phase === 'growing'), {
  seconds: 500,
  dt: 0.25,
  message: 'load adobe',
});
const mid = reload(s),
  op = mid.operations.find((o) => o.site === yard.id);
const remaining = op.growthRemaining;
mid.weather.rainMmPerHour = 1;
biologicalStep(mid, 10);
assert.equal(op.growthRemaining, remaining);
mid.weather.rainMmPerHour = 0;
biologicalStep(mid, DAY * 100);
advanceUntil(mid, () => mid.materials.adobe_bricks === 6, { seconds: 500, dt: 0.25, message: 'deliver adobe' });
reload(mid);
const {
  s: t,
  sites: [bench],
  sys,
} = village({ buildings: ['earthworks'], materials: { sifted: 6, fibre: 2 } });
sys.nodes[bench.id].water[0] = 20;
assert.equal(queueProduction(t, bench.id, 'mould'), '');
advanceUntil(t, () => t.operations.some((o) => o.recipe === 'mould' && o.waterPaid), {
  seconds: 250,
  dt: 0.25,
  message: 'pay for process water',
});
advanceUntil(t, () => t.materials.wet_adobe === 6, { seconds: 500, dt: 0.25, message: 'mould and haul' });
assert(t.productionAccounting.batches.mould === 1);
reload(t);
const { s: u } = village({ sandbox: true });
assert(storedMaterials(u) < storageCapacity(u), "Sandbox needs room to return every production batch");
u.industry = { key: 'home-family', design: regionalDesign('cerrado'), active: false, route: 'buy', orders: {} };
let placed = false;
for (let x = 10; x < 50 && !placed; x++)
  for (let z = 10; z < 50; z++)
    if (!placementError(u, 'home-family', x, z)) {
      assert.equal(plan(u, 'home-family', x, z), '');
      placed = true;
      break;
    }
assert(placed);
const house = u.projects.at(-1);
assert(house.billOfMaterials.rammed);
assert.equal(house.delivered, requiredLoads(house));
reload(u);
console.log('Local industry, water, drying, hauling, plans and saves passed.');

// A placed blueprint consumes the prepared stock and keeps the selected bill
// after the one-shot preference has cleared.
const { s: g } = village({
  materials: { earth: 8, seedlings: 8, ollas: 2, pipes: 1, bamboo: 2 },
  buildings: ['weaving'],
});
g.industry = { key: 'garden', route: 'local', active: true, orders: {}, design: {}, mutirao: true };
advanceUntil(g, () => g.materials.trellis === 1, {
  seconds: 800,
  dt: 0.25,
  message: 'split bamboo and lash a trellis from the garden plan',
});
assert.equal(g.materials.strips, 2);
// Another resident can deliver newly gathered poles before the trellis is ready.
const bambooEntries = g.materialLedger.entries.filter(e => e.id === 'bamboo');
assert.equal(bambooEntries.filter(e => e.reason === 'production input').reduce((n,e) => n + e.quantity, 0), -2);
assert.equal(g.materials.bamboo, bambooEntries.filter(e => e.quantity > 0).reduce((n,e) => n + e.quantity, 0));
let placedGarden = false;
for (let x = 10; x < 50 && !placedGarden; x++)
  for (let z = 10; z < 50; z++)
    if (!placementError(g, 'garden', x, z)) {
      assert.equal(plan(g, 'garden', x, z), '');
      placedGarden = true;
      break;
    }
assert(placedGarden);
assert.equal(g.industry.key, null);
assert.equal(g.materials.ollas, 0);
assert.equal(g.community.events.find((e) => e.kind === 'mutirao').site, g.projects.at(-1).id);
assert.equal(reload(g).projects.at(-1).billOfMaterials.trellis, 1);
g.industry.orders = { split: { mode: 'surplus', target: -1, season: 'Spring' } };
assert.equal(restoreWithReason(save(g)).state, null);
console.log('Planned garden, automatic dependencies, mutirão and order validation passed.');

const finishes = new Set();
for (const roof of ['thatch', 'roofing']) {
  const home = functionalHome('home-family');
  applyLocalFinishes(home, { [roof]: 1, rammed: 1 });
  finishes.add(home.getObjectByName('roof-tile').material.color.getHex());
  home.traverse((part) => {
    if (part.geometry) assert(part.geometry.attributes.position.array.every(Number.isFinite));
  });
}
assert.equal(finishes.size, 2);

// Exercise the actual resident/return path for every workshop. Sandbox
// replenishes inputs between jobs and skips multi-day passive waits.
for (const [key, r] of Object.entries(localProcesses)) {
  const { s, sites: [site] } = village({ sandbox: true, buildings: [r.kind] });
  assert.equal(queueProduction(s, site.id, key), '', key);
  const op = s.operations.at(-1);
  advanceUntil(s, () => op.done, { seconds: DAY * 3, dt: 0.5, message: key });
  reload(s);
}
console.log('Residents completed every local recipe in Sandbox.');
