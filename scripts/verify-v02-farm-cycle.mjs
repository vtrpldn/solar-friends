import assert from 'node:assert/strict';
import {village, advanceUntil, DAY} from './fixtures.mjs';
import {enableFastNavigation, PROJECTS, queueProduction, tick, save, restore, restoreWithReason, maintainWater} from '../web/v02/weekend/simulation.js';
import {BIOLOGY,biologicalStep} from '../web/v02/weekend/biological-production.js';
import {ensureAnimalCare} from '../web/v02/weekend/animal-care.js';
import {ensureCultivation, daysToHarvest} from '../web/v02/weekend/cultivation.js';
import {residentCareJob,residentProject,productionActivity} from '../web/v02/weekend/project-ui.js';
import {queueAnimalCare} from '../web/v02/weekend/asset-upkeep.js';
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
{
  const {s,sites:[p]}=village({buildings:['garden'],materials:{compost:12}});
  const beds=ensureCultivation(s,p).beds;
  for(const [i,b] of beds.entries())Object.assign(b,{stage:'growing',growth:.3,fertility:i===3?.9:.5,amendmentKg:[.05,1,2,0][i]});
  tick(s,.1);
  assert.deepEqual(s.operations.filter(o=>o.recipe==='farm_amend').map(o=>o.farm.bed),[0],
    'depleted soil can receive another dressing despite traces of previous compost');
  assert.equal(s.materials.compost,9);
  const op=s.operations.find(o=>o.recipe==='farm_amend');
  op.work=op.farm.work/2;
  assert.equal(productionActivity(s,p,{farm_amend:{work:1,name:'Compost'}}).progress,.5);
}
{
  const {s,sites:[p],sys}=village({buildings:['coop'],materials:{fodder:1}});
  sys.nodes[p.id].water[0]=4;
  assert.equal(queueAnimalCare(s,p,'coop'),'');
  advanceUntil(s,()=>s.upkeep.jobs.some(j=>j.care&&j.partsPaid),{seconds:300});
  const r=s.people.find(r=>residentCareJob(s,r)?.target===p.id);
  assert.equal(residentProject(s,r),p,'feeding residents point to their own pen');
}
{
  // A ration running out at 05:00 must be topped up before everyone sleeps.
  const {s,sites:[p],sys}=village({buildings:['goat_pasture'],materials:{fodder:6},time:8*DAY/24});
  delete s.opening;
  const a=ensureAnimalCare(s,p,p.key);
  Object.assign(a,{feed:1.5,water:8});
  sys.nodes[p.id].water[0]=16;
  tick(s,.1);
  assert(s.upkeep.jobs.some(j=>j.target===p.id&&j.care),'make a late afternoon round');
  advanceUntil(s,()=>a.feed>3,{seconds:240,message:'evening ration'});
}
{
  const {s,sites:[p,tank],sys}=village({buildings:['coop','well'],materials:{fodder:1},time:10*DAY/24});
  delete s.opening;
  sys.nodes[p.id].water[0]=0;
  sys.nodes[tank.id].water[0]=150;
  const pipe={id:sys.nextLink++,kind:'fresh',from:tank.id,to:0,work:0,required:30};
  sys.links.push(pipe);
  advanceUntil(s,()=>p.animalCare?.feed>0,{seconds:250,message:'pen water and feed after dusk'});
  assert(s.operations.some(o=>o.water?.to===p.id&&o.done));
  assert.equal(pipe.work,0,'after-hours pen care should not start a pipe installation');
}
{
  // Two loads of manure yield enough to dress one 4.8 m² bed and leave 1 kg.
  const {s,sites:[pen,station,garden]}=village({
    buildings:['goat_pasture','compost','garden'],materials:{fodder:10},emergencyFood:false,
  });
  Object.assign(ensureAnimalCare(s,pen,pen.key),{feed:2,water:12,manureKg:8.2});
  const beds=ensureCultivation(s,garden).beds;
  for(const b of beds)Object.assign(b,{stage:'growing',growth:.4,fertility:.95});
  beds[0].fertility=.55;
  const curing=()=>s.operations?.find(o=>o.site===station.id&&o.recipe==='compost'&&o.phase==='growing'&&!o.done);
  for(let i=0;i<2;i++){
    advanceUntil(s,curing,{seconds:1200,message:'start compost batch '+(i+1)});
    const batch=curing();
    assert.equal(s.materials.compost,2*i);
    assert.equal(batch.growthRemaining,BIOLOGY.compost.days*DAY);
    // Accelerate just the curing clock. Residents still do all the work.
    const clock={...s,operations:[batch]};
    biologicalStep(clock,batch.growthRemaining-1);
    assert.equal(batch.phase,'growing');
    biologicalStep(clock,1);
    assert.equal(batch.phase,'process');
    advanceUntil(s,()=>batch.done,{seconds:750,message:'haul finished compost'});
  }
  advanceUntil(s,()=>beds[0].amendmentAppliedKg>0,{seconds:750,message:'amend depleted bed'});
  assert.equal(beds[0].amendmentAppliedKg,3);
  assert.equal(s.materials.compost,1);
  assert(restore(save(s)));
}
console.log('PASS manure collection, delivery, compost curing and application, pen water sources, harvest priority and estimates');
