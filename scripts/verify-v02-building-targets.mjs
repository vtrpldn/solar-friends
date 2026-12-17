import assert from 'node:assert/strict';
import {advanceUntil,village} from './fixtures.mjs';
import {salePreview,economyPolicies} from '../web/v02/weekend/economy-policies.js';
import {PROJECTS,PROCESSES,MATERIALS,materialCount,save,restore,tick,residentWorkPlan,setBuildingTarget} from '../web/v02/weekend/simulation.js';
import {storeDestinations} from '../web/v02/weekend/stores.js';

{
  const {s,sites:[a,b],sys}=village({buildings:['workshop','workshop'],materials:{frames:0,planks:12,hardware:12}});
  const target={recipe:'frames',target:1};
  for(const p of [a,b]){
    assert(setBuildingTarget(s,p.id,{recipe:'meals',target:1}));
    assert(setBuildingTarget(s,p.id,{...target,target:-1}));
    assert.equal(setBuildingTarget(s,p.id,target),'');
  }
  sys.nodes[a.id].enabled=false;
  assert.match(residentWorkPlan(s,a).reason,/off/);
  sys.nodes[a.id].enabled=true;
  tick(s,.1);
  assert.equal(s.operations.filter(o=>o.recipe==='frames').length,1);
  assert.equal(s.materials.planks,10);
  assert.equal(residentWorkPlan(s,b).stock,1);
  assert.match(residentWorkPlan(s,b).reason,/met/);
  const loaded=restore(save(s));
  assert.deepEqual(loaded?.projects.find(p=>p.id===a.id)?.replenish,target);
  assert.equal(setBuildingTarget(s,a.id,null),'');
  assert(s.operations.some(o=>o.site===a.id&&!o.done),'clearing the target keeps the reserved batch');
  economyPolicies(s).sales.frames={enabled:true,above:0,keep:0,daily:0};
  assert.equal(salePreview(s,'frames',MATERIALS,PROCESSES,materialCount).reserve,1);
  b.replenish.target=0;
  assert.equal(restore(save(s)),null);
}
const run=village({buildings:[{key:'workshop',x:40,z:35}],materials:{planks:20,hardware:12,frames:0}});
const workshop=run.sites[0];
assert.equal(setBuildingTarget(run.s,workshop.id,{recipe:'frames',target:2}),'');
advanceUntil(run.s,()=>run.s.materials.frames===2,{message:'residents deliver both batches'});
assert.equal(residentWorkPlan(run.s,workshop).reason,'Target met.');
assert(restore(save(run.s)));
const free=village({sandbox:true,buildings:['workshop']});
assert.match(setBuildingTarget(free.s,free.sites[0].id,{recipe:'frames',target:2}),/unlimited/);
const kitchen=village({buildings:['kitchen'],materials:{food:4,meals:0}});
const k=kitchen.sites[0];
assert.equal(setBuildingTarget(kitchen.s,k.id,{recipe:'meals',target:20}),'');
assert.match(residentWorkPlan(kitchen.s,k).reason,/reserve/);
const {s,sites:[near,local]}=village({buildings:[{key:'warehouse',x:40,z:35},{key:'warehouse',x:47,z:35}]});
const first=x=>storeDestinations(s,PROJECTS,{frames:1},{x,z:35})[0];
assert.equal(first(40),near);
local.localIntake=true;
assert.equal(first(40),local);
assert.equal(first(35),near);
local.storagePaused=true;
assert.equal(first(40),near);
assert(restore(save(s)));
console.log('PASS building targets, shared stock, food reserves, validation, power and local warehousing');
