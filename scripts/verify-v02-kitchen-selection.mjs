import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {kitchenPlan} from '../web/v02/weekend/food-policy.js';
import {productionAction,runProductionAction} from '../web/v02/weekend/food-controls.js';
import {PROCESSES,productionBlocker,storedMaterials,storageCapacity,save,restore} from '../web/v02/weekend/simulation.js';

const api={blocker:productionBlocker,stored:storedMaterials,capacity:storageCapacity};
const plan=(s,p)=>kitchenPlan(s,p,PROCESSES,api,'camp-kitchen');
const greens='camp_cook_greens',beans='camp_cook_beans';
{
  const {s,sites:[p]}=village({zero:true,food:{beans:2},buildings:['camp-kitchen']});
  assert.equal(productionAction(s,p.id,beans).reason,'Missing 2 kg bush beans + 6 kg raw wood.');
  p.replenish={recipe:greens,target:8};
  assert.equal(plan(s,p).reason,'Following the building stock target.');
  assert.equal(productionAction(s,p.id,beans).reason,'Missing 2 kg bush beans + 6 kg raw wood.');
}
for(const stock of [{},{beans:4},{greens:4},{corn:2,cowpea:2}]){
  const {s,sites:[p]}=village({zero:true,materials:{logs:1},food:stock,buildings:['camp-kitchen']});
  const loaded=restore(save(s));
  assert(loaded);
  for(const state of [s,loaded]){
    const site=state.projects.find(b=>b.id===p.id);
    assert(!site.replenish);
    const automatic=plan(state,site);
    for(const recipe of [greens,beans,greens,'camp_pot']){
      const action=productionAction(state,p.id,recipe);
      assert.equal(action.disabled,!stock[Object.keys(PROCESSES[recipe].input)[0]],recipe);
      if(action.disabled)assert.equal(runProductionAction(state,p.id,recipe),action.reason);
      assert.deepEqual(plan(state,site),automatic);
    }
    assert(!state.operations?.some(o=>o.site===p.id));
    if(!Object.keys(stock).length)assert.equal(automatic.reason,'Missing 2 corn.');
    else {
      const recipe=stock.beans?beans:stock.greens?greens:'camp_pot';
      assert.equal(automatic.recipe,recipe);
      assert.match(runProductionAction(state,p.id,recipe),/Job queued/);
      assert.equal(state.operations.find(o=>o.site===p.id).recipe,recipe);
      assert.equal(state.materials.logs,0);
    }
  }
}
console.log('PASS camp kitchen automatic planning, manual selection, stock gates and reload.');
