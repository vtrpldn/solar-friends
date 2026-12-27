import assert from 'node:assert/strict';
import {village,advanceUntil,advance,DAY} from './fixtures.mjs';
import {PROCESSES,save,restoreWithReason,enableFastNavigation,setBuildingTarget,residentWorkPlan,tick,queueProduction,removeProject} from '../web/v02/weekend/simulation.js';
import {productionAction,runProductionAction} from '../web/v02/weekend/food-controls.js';
import {canSwitchBuilding,switchBuilding} from '../web/v02/weekend/infrastructure.js';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {eatMeal,foodChange} from '../web/v02/weekend/food-storage.js';
import {productionStock} from '../web/v02/weekend/food-planning.js';

const dry='dry_corn',cook='camp_cook_corn';
function setup(expires=8*DAY){
  const fixture=village({seed:2,zero:true,emergencyFood:false,food:{corn:[6,[{n:6,expires}]],food:25},
    buildings:['solar-dryer','camp-kitchen'],materials:{logs:1}});
  foodPolicy(fixture.s).automatic=false;
  return fixture;
}
const target=(s,p,recipe)=>assert.equal(setBuildingTarget(s,p.id,recipe?{recipe,target:4}:null),'');
const reload=s=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
};
const stock=(s,id)=>productionStock(s,PROCESSES[id],PROCESSES);
const wait=(s,test,message)=>advanceUntil(s,test,{dt:.5,seconds:10*DAY,message});

{
  const {s,sites:[dryer,k],sys}=setup();
  assert(!canSwitchBuilding(sys,sys.nodes[dryer.id]));
  target(s,dryer,dry);
  target(s,dryer,null);
  tick(s,.1);
  assert.equal(s.materials.corn,6);
  assert.equal(queueProduction(s,k.id,cook),'');
  target(s,dryer,dry);
  assert.equal(s.materials.corn,2);
  assert(!residentWorkPlan(s,dryer).recipe);
  assert(queueProduction(s,dryer.id,dry));
  assert.equal(stock(s,cook),4);
  assert.equal(stock(s,dry),0);
  assert.equal(s.materials.corn,2);
}
{
  const {s,sites:[dryer,k]}=setup();
  target(s,k,cook);
  assert.equal(queueProduction(s,dryer.id,dry),'');
  const op=s.operations.at(-1);
  assert(!residentWorkPlan(s,k).recipe);
  assert.equal(s.materials.corn,0);
  assert(queueProduction(s,dryer.id,'dry_produce'));
  target(s,dryer,dry);
  for(const phase of ['pickup','process','growing','process','return']){
    wait(s,()=>op.phase===phase,phase);
    const copy=reload(s),site=copy.projects.find(p=>p.id===dryer.id);
    assert.equal(stock(copy,dry),4);
    assert.equal(stock(copy,cook),0);
    assert.equal(copy.materials.meals,0);
    assert.match(removeProject(copy,site.id,'salvage'),/active batch/);
    assert.equal(site.replenish.recipe,dry);
    target(copy,site,null);
    assert.equal(copy.materials.corn,0);
    assert.equal(copy.operations.find(o=>o.id===op.id&&!o.done)?.phase,phase);
    assert(queueProduction(copy,site.id,'dry_produce'));
    if(phase==='growing')assert.equal(copy.operations.find(o=>o.id===op.id).growthRemaining,op.growthRemaining);
  }
  const loaded=reload(s);
  target(loaded,dryer,null);
  wait(loaded,()=>loaded.materials.meals===4,'deliver one preserved batch');
  assert.equal(loaded.productionAccounting.batches[dry],1);
  assert.equal(loaded.materials.corn,0);
  assert.equal(stock(loaded,dry),4);
  assert.equal(stock(loaded,cook),0);
  foodChange(loaded,'food',-loaded.materials.food);
  assert(eatMeal(loaded));
  assert.equal(stock(reload(loaded),dry),3);
}
{
  const {s,sites:[k],sys}=village({zero:true,food:{food:30},buildings:['kitchen']});
  target(s,k,'meals');
  assert(switchBuilding(sys,k.id));
  assert.match(residentWorkPlan(s,k).reason,/off/);
  assert(productionAction(s,k.id,'meals').switchOn);
  assert.match(runProductionAction(s,k.id,'meals'),/Switched on/);
  assert.equal(s.materials.food,30);
  tick(s,.1);
  assert.equal(s.operations.filter(o=>o.site===k.id).length,1);
  assert.equal(s.materials.food,26);
  assert(switchBuilding(sys,k.id));
  const loaded=reload(s);
  assert.equal(loaded.infrastructure.nodes[k.id].enabled,false);
  advance(loaded,{seconds:20,dt:.5});
  assert.equal(loaded.operations.find(o=>o.site===k.id).work,0);
  assert.equal(loaded.materials.food,26);
  loaded.infrastructure.nodes[k.id].water[0]=6;
  loaded.infrastructure.biogas=5;
  assert(switchBuilding(loaded.infrastructure,k.id));
  wait(loaded,()=>loaded.materials.meals===4,'resume the reserved kitchen batch');
  assert.equal(loaded.productionAccounting.batches.meals,1);
}
{
  const {s,sites:[dryer,k]}=setup(200);
  target(s,dryer,dry);
  target(s,k,cook);
  assert.match(residentWorkPlan(s,dryer).reason,/expire/i);
  tick(s,.1);
  assert(!s.operations.some(o=>o.site===dryer.id));
  assert.equal(s.operations.find(o=>o.site===k.id)?.recipe,cook);
  wait(s,()=>s.materials.meals===4,'cook the short-lived corn instead');
  assert.equal(stock(s,cook),4);
  assert.equal(stock(s,dry),0);
}
{
  // A manual batch counts toward a different kitchen's fresh meal target.
  // Once eaten, the target requests a whole batch, without reserving twice.
  const {s,sites:[a,b]}=village({zero:true,emergencyFood:false,food:{corn:8,beans:4,food:20},
    materials:{logs:3},buildings:['camp-kitchen','camp-kitchen']});
  foodPolicy(s).automatic=false;
  target(s,b,cook);
  assert.equal(queueProduction(s,a.id,'camp_cook_beans'),'');
  assert.equal(residentWorkPlan(s,b).reason,'Target met.');
  wait(s,()=>s.materials.meals===4,'deliver the manual meal batch');
  assert.equal(s.materials.corn,8);
  // Residents can gather fallen branches while the cook works.
  const fuelUsed=()=>s.materialLedger.entries.filter(e=>e.id==='logs'&&e.reason==='production input')
    .reduce((n,e)=>n-e.quantity,0);
  assert.equal(fuelUsed(),1);
  assert(eatMeal(s));
  assert.equal(stock(s,cook),3);
  wait(s,()=>s.operations.some(o=>o.site===b.id),'replace consumed meals');
  assert.equal(stock(s,cook),7);
  assert.equal(s.materials.corn,4);
  assert.equal(fuelUsed(),2);
  const loaded=reload(s);
  wait(loaded,()=>loaded.materials.meals===7,'finish one replacement batch');
  assert.equal(loaded.productionAccounting.batches[cook],1);
  assert.equal(loaded.productionAccounting.batches.camp_cook_beans,1);
  assert.equal(loaded.materials.corn,4);
}
{
  // The target guard does not prohibit manual orders or spend the raw food.
  const {s,sites:[dryer]}=village({zero:true,food:{food:[24,[{n:6,expires:300},{n:18,expires:DAY}]]},buildings:['solar-dryer']});
  target(s,dryer,'dry_produce');
  assert.match(residentWorkPlan(s,dryer).reason,/expire/i);
  assert.equal(s.materials.food,24);
  assert.equal(queueProduction(s,dryer.id,'dry_produce'),'');
  assert.equal(s.materials.food,18);
}
console.log('PASS dryer and kitchen reservations, stock targets, target clearing, expiry, consumption, switching and reload');
