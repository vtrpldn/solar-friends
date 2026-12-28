import assert from 'node:assert/strict';
import {advance,village} from './fixtures.mjs';
import {authorize,defaults,found} from '../web/v02/weekend/commons.js';
import {restoreWithReason,save,setBuildingTarget,setProductionSetting} from '../web/v02/weekend/simulation.js';

const target={recipe:'wash',target:1000};
const setup=()=>village({buildings:['earthworks'],materials:{earth:30}});
const reload=s=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  return state;
};
for(const dt of [.1,1]){
  const {s,sites:[bench]}=setup();
  assert(found(s));
  assert.match(setBuildingTarget(s,bench.id,target),/Roda/);
  assert.match(setBuildingTarget(s,bench.id,target),/Roda/);
  assert.equal(s.commons.queue.length,1);
  assert.deepEqual(s.commons.queue[0].subjects,['work','water']);
  assert.match(s.commons.queue[0].label,/16 L per batch/);
  advance(s,{seconds:12,dt});
  assert.equal(bench.replenish,undefined);
  assert(!s.operations.some(o=>o.site===bench.id&&(o.water||o.recipe==='wash')));
  assert.equal(authorize(s,s.commons.queue[0]),'');
  const next=reload(s);
  advance(next,{seconds:24,dt});
  const site=next.projects.find(p=>p.id===bench.id);
  assert.deepEqual(site.replenish,target);
  assert.equal(next.commons.decisions.filter(p=>p.type==='productionTarget').length,1);
  assert(next.operations.some(o=>o.site===bench.id&&o.recipe==='wash'));
  assert.equal(setBuildingTarget(next,site.id,{recipe:'wash',target:5}),'');
  assert.match(setBuildingTarget(next,site.id,target),/Roda/);
  assert.equal(setBuildingTarget(next,site.id,null),'');
  assert(next.operations.some(o=>o.site===bench.id&&o.recipe==='wash'),'clearing keeps accepted batches');
}
{
  const {s,sites:[bench]}=setup();
  assert(found(s,{...defaults(),reserve:1000}));
  setBuildingTarget(s,bench.id,target);
  const [p]=s.commons.queue;
  authorize(s,p);
  advance(s,{seconds:22});
  assert.equal(p.results.water,'Held');
  assert.equal(bench.replenish,undefined);
}
{
  const {s}=village();
  assert(found(s));
  const before=s.craftBudget;
  for(const key of ['autoCraft','automatic']){
    assert.equal(setProductionSetting(s,key,false),'');
    assert.match(setProductionSetting(s,key,true),/Roda/);
  }
  for(const key of ['dailyBudget','restockBudget','craftBudget'])
    assert.match(setProductionSetting(s,key,245.75),/Roda/);
  assert.equal(s.craftBudget,before);
  assert.equal(s.autoCraft,false);
  assert.equal(s.upkeep.automatic,false);
  for(const p of s.commons.queue)assert.equal(authorize(s,p),'');
  const next=reload(s);
  advance(next,{seconds:22});
  assert.equal(next.craftBudget,245.75);
  assert.equal(next.upkeep.restockBudget,245.75);
  assert.equal(next.upkeep.dailyBudget,245.75);
  assert.equal(next.upkeep.automatic,true);
  assert.equal(next.autoCraft,true);
  assert.equal(setProductionSetting(next,'craftBudget',0),'');
  assert.equal(reload(next).craftBudget,0);
}
console.log('Recurring targets, water objections and daily production limits verified.');
