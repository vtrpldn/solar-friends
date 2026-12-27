import assert from 'node:assert/strict';
import {village,advanceUntil,DAY} from './fixtures.mjs';
import {planField,resizeField,queueBedJob,configureBed,save,restore,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {CROPS,LEGUME_CREDIT,cropPlan,setCropPlan,restingBed,daysToHarvest,ensureCultivation,finishFarmJob} from '../web/v02/weekend/cultivation.js';
import {upcomingMilestones} from '../web/v02/weekend/time-skip-milestones.js';

// Let residents carry one harvest through a save, sow the alternate crop
// from the right stock and return to their original crop. A neighbour rests.
let {s}=village({sandbox:true,materials:{beans_seed:5,corn_seed:5}});
assert.equal(planField(s,s.stock.x-4,s.stock.z-4,[2,2]),'');
const site=s.projects.at(-1).id;
const beds=()=>s.projects.find(p=>p.id===site).cultivation.beds;
const work=()=>s.operations?.filter(o=>o.site===site&&o.farm)||[];
for(const b of beds()){
 assert.equal(cropPlan(b),'repeat');
 assert.equal(configureBed(s,site,b.id,{crop:'beans'}),'');
 b.fertility=.75;
}
advanceUntil(s,()=>work().some(o=>o.farm.action==='plant'&&!o.done));
assert(setCropPlan(beds()[0],'corn'));
assert(setCropPlan(beds()[1],'rest'));
advanceUntil(s,()=>work().some(o=>o.farm.bed===0&&o.farm.action==='harvest'&&o.phase==='return'&&!o.done));
s=restore(save(s));
assert(s);
enableFastNavigation(s);
const [a,b]=beds(),load=work().find(o=>o.farm.bed===0&&o.farm.action==='harvest');
assert.equal(load.farm.crop,'beans');
assert(load.harvestOutput.beans>0&&!load.harvestOutput.corn);
assert.equal(a.crop,'corn');
assert.equal(cropPlan(a),'beans');
assert.equal(a.legumeCredit,LEGUME_CREDIT);
const fertility=a.fertility;
advanceUntil(s,()=>a.stage==='harvestable');
assert(load.done);
assert.deepEqual(work().find(o=>o.farm.action==='plant'&&o.farm.crop==='corn').input,{corn_seed:1});
assert(a.fertility>=fertility+LEGUME_CREDIT);
assert.equal(a.legumeCredit,undefined);
// Replanted corn stays available but no longer starts a second harvest
// the same day. Jump to the due date and let residents do the actual work.
assert.equal(a.sandboxHarvestAt,a.ripeAt+CROPS.corn.days*DAY);
advanceUntil(s,()=>restingBed(b));
assert.equal(a.crop,'corn');
s.time=a.sandboxHarvestAt;
advanceUntil(s,()=>a.crop==='beans');
assert.equal(cropPlan(a),'corn');
assert(restingBed(b));
assert.equal(work().filter(o=>o.farm.bed===1&&o.farm.action==='prepare').length,1);
assert.match(queueBedJob(s,site,b.id,'prepare'),/resting/);
assert(setCropPlan(b,'repeat'));
advanceUntil(s,()=>b.stage==='harvestable');
assert.equal(b.crop,'beans');
assert.equal(b.legumeCredit,undefined);
assert(b.fertility<.75,'consecutive legumes do not earn a rotation bonus');

// A small cowpea bed may carry two whole kg home by completing an earlier fraction.
const {s:field}=village({sandbox:true});
assert.equal(planField(field,50,50,[2,2]),'');
const p=field.projects.at(-1),bed=p.cultivation.beds[0];
Object.assign(bed,{crop:'cowpea',stage:'harvestable',growth:1,ripeAt:0,standingBiomassKg:2.4});
assert(setCropPlan(bed,'pumpkin'));
p.harvestRemainder={cowpea:.85};
assert.equal(queueBedJob(field,p.id,0,'harvest'),'');
const op=field.operations.at(-1);
finishFarmJob(field,p,op);
Object.assign(op,{work:op.farm.work,phase:'return',done:true});
assert.deepEqual(op.harvestOutput,{cowpea:2});
assert(restore(save(field)));
assert.equal(resizeField(field,p.id,[3,3]),'');
const retained=p.cultivation.beds[0];
assert.equal(retained.crop,'pumpkin');
assert.equal(cropPlan(retained),'cowpea');
assert.equal(retained.legumeCredit,LEGUME_CREDIT);
assert.equal(cropPlan(p.cultivation.beds.at(-1)),'repeat');
assert(restore(save(field)));
for(const invalid of [{rotation:'__proto__'},{rotation:['corn']},{legumeCredit:.07},{legumeCredit:-1}]){
 const bad=JSON.parse(save(field));
 Object.assign(bad.projects.find(q=>q.id===p.id).cultivation.beds[0],invalid);
 assert.equal(restore(JSON.stringify(bad)),null);
}

const {s:garden,sites:[plot]}=village({buildings:['garden']});
const [cleared,late,damaged,growing]=ensureCultivation(garden,plot).beds;
for(const q of [cleared,late,damaged]){
 Object.assign(q,{crop:'beans',growth:1,stage:'harvestable',ripeAt:0,standingBiomassKg:9});
 assert(setCropPlan(q,'greens'));
}
cleared.stage='failed';
finishFarmJob(garden,plot,{farm:{bed:cleared.id,action:'clear'}});
damaged.droughtDamage=.5;
finishFarmJob(garden,plot,{farm:{bed:damaged.id,action:'harvest'}});
assert.equal(damaged.legumeCredit,LEGUME_CREDIT/2);
garden.time=2*CROPS.beans.window*DAY;
finishFarmJob(garden,plot,{farm:{bed:late.id,action:'harvest'}});
for(const q of [cleared,late]){
 assert.equal(q.crop,'beans');
 assert.equal(cropPlan(q),'greens');
 assert.equal(q.legumeCredit,undefined);
}

// In the dry season the crop's own seasonal floor affects the forecast.
garden.worldSettings={biome:'caatinga'};
garden.time=0;
Object.assign(growing,{stage:'growing',growth:.5,crop:'cassava',fertility:1,moisture:.4});
const before=structuredClone(growing),days=.5*CROPS.cassava.days/CROPS.cassava.season;
assert.equal(daysToHarvest(garden,plot,growing),days);
assert.equal(upcomingMilestones(garden,300).find(e=>e.title.includes('Cassava')).remaining,days*DAY);
assert.equal(daysToHarvest(garden,{key:'greenhouse'},growing),.5*CROPS.cassava.days);
assert.deepEqual(growing,before);
growing.moisture=0;
assert.equal(daysToHarvest(garden,plot,growing),Infinity);

// Two pollinated beds leave .992 kg at the site. A third produces 4.032 kg,
// so its returning load contains five kilos even after it rotates to beans.
{
 const {s}=village({seed:0,camp:'clearing'});
 assert.equal(planField(s,35,24,[3,2]),'');
 const field=s.projects.at(-1);
 for(const [i,pollination] of [.11,.11,.12].entries()){
  const bed=field.cultivation.beds[i];
  Object.assign(bed,{crop:'pumpkin',stage:'harvestable',growth:1,ripeAt:0,standingBiomassKg:6,pollination});
  assert(setCropPlan(bed,'beans'));
  assert.equal(queueBedJob(s,field.id,i,'harvest'),'');
  const op=s.operations.at(-1);
  finishFarmJob(s,field,op);
  Object.assign(op,{work:op.farm.work,phase:'return',done:i<2});
  assert.equal(op.harvestOutput.pumpkin,3+i);
  assert.equal(bed.crop,'beans');
  assert(restore(save(s)),`reload after pumpkin bed ${i+1}`);
 }
 s.operations.at(-1).harvestOutput.pumpkin=7;
 assert.equal(restore(save(s)),null,'reject more than a fully pollinated bed plus carry');
}
console.log('PASS crop rotation, delivery across reload, rest and resume, legume fertility, resizing and seasonal harvest estimates');
