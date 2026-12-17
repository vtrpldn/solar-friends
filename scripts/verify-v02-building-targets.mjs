import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {PROJECTS,save,restore,tick,residentWorkPlan,setBuildingTarget} from '../web/v02/weekend/simulation.js';
import {storeDestinations} from '../web/v02/weekend/stores.js';

{
  const sandbox=false;
  const {s,sites:[a,b],sys}=village({sandbox,buildings:['workshop','workshop'],materials:{frames:0,planks:12,hardware:12}});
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
  b.replenish.target=0;
  assert.equal(restore(save(s)),null);
}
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
