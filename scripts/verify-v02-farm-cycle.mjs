import assert from 'node:assert/strict';
import {village, advanceUntil, DAY} from './fixtures.mjs';
import {enableFastNavigation, PROJECTS, queueProduction, tick, save, restore, restoreWithReason, maintainWater} from '../web/v02/weekend/simulation.js';
import {ensureAnimalCare} from '../web/v02/weekend/animal-care.js';
import {ensureCultivation, daysToHarvest} from '../web/v02/weekend/cultivation.js';
import {upcomingMilestones} from '../web/v02/weekend/time-skip-milestones.js';

for (const [kind,recipe] of [['goat_pasture','clean_pasture'],['coop','clean_coop']]) {
  const {s,sites:[p]}=village({buildings:[kind,'compost'],materials:{fodder:10},emergencyFood:false});
  const a=ensureAnimalCare(s,p,kind);
  Object.assign(a,{feed:1,water:2,manureKg:.9});
  assert.match(queueProduction(s,p.id,recipe),/1 kg/);
  a.manureKg=4.25;
  advanceUntil(s,()=>s.operations?.some(o=>o.recipe===recipe&&o.phase==='return'),{seconds:750,message:'resident cleans the pen'});
  const job=s.operations.find(o=>o.recipe===recipe);
  assert.equal(job.harvestOutput.scraps,4);
  assert(a.manureKg>=.25&&a.manureKg<.6);
  assert.equal(s.materials.scraps,0,'no stock until hauled');
  assert(queueProduction(s,p.id,recipe),'cannot double collect');
  const loaded=restore(save(s));
  assert(loaded,restoreWithReason(save(s)).reason);
  enableFastNavigation(loaded);
  const delivery=loaded.operations.find(o=>o.id===job.id);
  assert.equal(delivery.harvestOutput.scraps,4);
  const corrupt=structuredClone(loaded);
  delete corrupt.operations.find(o=>o.id===job.id).harvestOutput;
  assert.equal(restore(save(corrupt)),null,'missing load must not restore as a full batch');
  advanceUntil(loaded,()=>delivery.done,{seconds:500,message:'resident delivers manure'});
  assert.equal(loaded.materials.scraps,4);
  assert.equal(loaded.materials.compost,0,'organic matter must mature first');
  advanceUntil(loaded,()=>loaded.operations.some(o=>o.recipe==='compost'&&o.phase==='growing'),{seconds:800,message:'compost starts curing'});
  // Residents may already have added new meal scraps while the bin is curing.
  assert(loaded.materialLedger.entries.some(e=>e.id==='scraps'&&e.reason==='production input'&&e.quantity===-4));
  assert.equal(loaded.materials.compost,0);
  assert(restore(save(loaded)));
}
{
  const {s,sites:[p]}=village({buildings:['coop']});
  const a=ensureAnimalCare(s,p,'coop');
  Object.assign(a,{feed:1,water:2,manureKg:2.4});
  assert.equal(queueProduction(s,p.id,'clean_coop'),'');
  advanceUntil(s,()=>s.operations.some(o=>o.recipe==='clean_coop'&&o.done),{seconds:500,message:'manual partial load to outdoor heap'});
  assert.equal(s.materials.scraps,2);
  assert(a.manureKg>=.4-1e-8&&a.manureKg<.5);
}
{
  const {s,sites:[goats,hens],sys}=village({buildings:['goat_pasture','coop']});
  sys.nodes[goats.id].water[0]=0;
  sys.nodes[hens.id].water[0]=6;
  sys.nodes[0].water[0]=0;
  s.upkeep={jobs:[{care:'goat_pasture',target:goats.id,done:false}]};
  maintainWater(s);
  assert.equal(s.operations.find(o=>o.water?.to===goats.id).water.from,-1,'fetch river water rather than drain the coop');
}
{
  const {s,sites:[p]}=village({buildings:['garden'],time:7*DAY});
  const beds=ensureCultivation(s,p).beds;
  for(const b of beds)Object.assign(b,{stage:'harvestable',ripeAt:s.time,growth:1});
  beds.at(-1).ripeAt=0;
  tick(s,.1);
  assert.equal(s.operations.find(o=>o.farm).farm.bed,beds.at(-1).id,'near-expiry greens take precedence');
  assert.equal(s.operations.filter(o=>o.farm?.action==='harvest').length,4);
  const b=beds[0];Object.assign(b,{stage:'growing',growth:.6,crop:'cassava'});
  s.worldSettings={biome:'caatinga'};
  s.time=225*DAY;
  const next=upcomingMilestones(s,200,{projects:PROJECTS}).find(e=>e.title.startsWith('Cassava'));
  assert(Math.abs(next.remaining/DAY-daysToHarvest(s,p,b))<1e-8);
  assert(next.remaining/DAY<=.4*270/.7+1e-8,'drought-adapted growth floor in forecasts');
}
console.log('PASS manure collection, delivery, compost curing, pen water sources, harvest priority and estimates');
