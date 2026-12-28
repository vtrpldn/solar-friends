// Production targets and budgets are everyday settings. Only a budget at the village's limit is asked.
import assert from 'node:assert/strict';
import {advance,village} from './fixtures.mjs';
import {defaults,found} from '../web/v02/weekend/commons.js';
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
  assert.equal(setBuildingTarget(s,bench.id,target),'');
  assert.equal(s.commons.queue.length,0,'a repeating batch needs no meeting');
  const next=reload(s);
  advance(next,{seconds:24,dt});
  const site=next.projects.find(p=>p.id===bench.id);
  assert.deepEqual(site.replenish,target);
  assert(next.operations.some(o=>o.site===bench.id&&o.recipe==='wash'));
  assert.equal(setBuildingTarget(next,site.id,{recipe:'wash',target:5}),'');
  assert.equal(setBuildingTarget(next,site.id,null),'');
  assert(next.operations.some(o=>o.site===bench.id&&o.recipe==='wash'),'clearing keeps accepted batches');
}
{
  const {s}=village();
  assert(found(s,{...defaults(),limit:250}));
  for(const key of ['autoCraft','automatic']){
    assert.equal(setProductionSetting(s,key,false),'');
    assert.equal(setProductionSetting(s,key,true),'');
  }
  for(const key of ['dailyBudget','restockBudget','craftBudget'])
    assert.equal(setProductionSetting(s,key,245.75),'');
  assert.equal(s.craftBudget,245.75);
  assert.match(setProductionSetting(s,'craftBudget',300),/^For the village to decide/);
  assert.equal(s.craftBudget,245.75,'a budget above the limit waits for the meeting');
  s.commons.session={present:s.people.map(r=>r.id)};
  const next=reload(s);
  advance(next,{seconds:2});
  assert.equal(next.craftBudget,300);
  assert.equal(next.upkeep.restockBudget,245.75);
  assert.equal(next.upkeep.automatic,true);
  assert.equal(next.autoCraft,true);
  assert.equal(setProductionSetting(next,'craftBudget',0),'');
  assert.equal(reload(next).craftBudget,0);
}
console.log('Recurring targets and production budgets verified.');
