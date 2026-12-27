import assert from 'node:assert/strict';
import {village,advance,advanceUntil} from './fixtures.mjs';
import {supplyRun,plan,cancelProject,save,restoreWithReason,enableFastNavigation,inboundStock,tick,MATERIALS,sellMaterial,queueWater,PROCESSES,PROJECTS} from '../web/v02/weekend/simulation.js';
import {equipmentSummary} from '../web/v02/weekend/equipment.js';
import {depotLoadCount} from '../web/v02/weekend/construction-logistics.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {freshLots} from '../web/v02/weekend/food-storage.js';

function fresh(opts={}){
  const {s}=village({money:10000,zero:true,emergencyFood:false,...opts});
  // Isolate the paid shipment from automatic gathering of the same material.
  s.nextFoodCheck=5000;
  return s;
}
function reload(s){
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
}
for(const cancelFirst of [false,true]){
  const s=fresh({wood:0});
  if(!cancelFirst)assert(supplyRun(s,'stone'));
  assert.equal(plan(s,'supply-5',30,-10),'');
  if(cancelFirst)assert(supplyRun(s,'stone'));
  const driver=(cancelFirst?s.secondTrip:s.trip).person;
  assert.equal(cancelProject(s,1),'');
  const loaded=reload(s);
  assert.equal(loaded.trip.person,driver);
  assert.equal(loaded.trip.material,'stone');
  assert(!loaded.secondTrip);
  assert.equal(loaded.money,s.money);
}

{
  let s=fresh({wood:592});
  assert.equal(plan(s,'supply-5',30,-10),'');
  assert(supplyRun(s,'stone'));
  const driver=s.trip.person;
  assert.equal(cancelProject(s,1),'');
  advanceUntil(s,()=>s.trip?.person===null,{seconds:200});
  assert.equal(s.trip.spaceNeeded,4);
  assert.equal(inboundStock(s),12);
  const r=s.people.find(r=>r.id===driver);
  assert.notEqual(r.action,'town');
  assert(!r.cargo);
  const money=s.money;
  s=reload(s);
  advance(s,{seconds:30});
  assert.equal(s.materials.stone,0);
  assert.equal(plan(s,'supply-5',30,-10),'');
  advanceUntil(s,()=>!s.trip,{seconds:500});
  assert.equal(s.materials.stone,12);
  assert.equal(s.money,money);
  assert.equal(inboundStock(s),0);
  reload(s);
}

for(const wheelbarrow of [0,1]){
  let s=fresh({materials:{wheelbarrow}});
  assert(supplyRun(s,'stone'));
  const cash=s.money;
  const loads=[];
  let picked=false,returned=false;
  for(let i=0;i<4000&&s.trip;i++){
    const before=s.materials.stone;
    tick(s,.1);
    const delta=s.materials.stone-before;
    if(delta)loads.push(delta);
    assert.equal(s.materials.stone+inboundStock(s),12,'each pack belongs to one place');
    if(s.trip?.load&&!picked){
      s=reload(s);picked=true;
      if(wheelbarrow){
        assert.equal(equipmentSummary(s,'wheelbarrow').available,0);
        assert(!sellMaterial(s,'wheelbarrow'));
      }
    }
    if(s.trip?.toCar&&!returned){
      s=reload(s);returned=true;
      assert(!s.people.find(p=>p.id===s.trip.person).cargo);
      if(wheelbarrow)assert.equal(equipmentSummary(s,'wheelbarrow').available,0,'one carrier keeps the barrow between loads');
    }
  }
  assert(picked&&returned);
  assert(!s.trip);
  assert.deepEqual(loads,wheelbarrow?[4,4,4]:Array(12).fill(1));
  assert.equal(s.money,cash);
  if(wheelbarrow)assert(equipmentSummary(s,'wheelbarrow').wear>0);
}

{
  let s=fresh({wood:0});
  assert.equal(plan(s,'shelter',38,-10),'');
  advanceUntil(s,()=>s.trip?.stagedUnits>0,{seconds:300});
  assert(s.projects[0].pendingMaterials);
  s=reload(s);
  advanceUntil(s,()=>!s.trip,{seconds:400});
  assert(!s.projects[0].pendingMaterials);
  assert.equal(s.wood,0);
}
{
  // Spoiled exports can return on the same car as a prepaid workbench order.
  let s=fresh({wood:0,food:{food:[12,[{n:4,expires:5},{n:8,expires:9000}]]}});
  assert(sellMaterial(s,'food'));
  assert.equal(plan(s,'supply-5',30,-10),'');
  advanceUntil(s,()=>s.trip?.toCar,{seconds:250});
  s=reload(s);
  advanceUntil(s,()=>!s.trip,{seconds:300});
  assert(!s.projects[0].pendingMaterials);
  assert.equal(s.materials.food,8);
  assert.equal(s.foodStorage.spoiled.food,4);
  reload(s);
}
assert.equal(depotLoadCount({stone:4},MATERIALS,0,4),1);
assert.equal(depotLoadCount({hardware:4},MATERIALS,0,4),4);
assert.equal(depotLoadCount({wood:8,hardware:4},MATERIALS,1,4),4);

{
  const s=fresh({buildings:['garden'],materials:{'watering-can':1}});
  const p=s.projects[0];
  // Leave the pipe shut so somebody has to carry the water.
  autoConnectUtilities(s,PROJECTS);
  for(const l of s.infrastructure.links)if(l.to===p.id)l.enabled=false;
  assert.equal(queueWater(s,0,p.id),'');
  advanceUntil(s,()=>equipmentSummary(s,'watering-can').wear>0,{seconds:300});
  assert(!sellMaterial(s,'watering-can'));
  reload(s);
}
{
  const s=fresh({buildings:['greenhouse'],materials:{'produce-crates':1}});
  const recipe=PROCESSES.greenhouse;
  s.operations=[{id:1,site:s.projects[0].id,recipe:'greenhouse',phase:'return',work:recipe.work,foodOutput:{food:freshLots(s,'food',recipe.output.food)}}];
  s.nextOperation=2;
  advanceUntil(s,()=>equipmentSummary(s,'produce-crates').wear>0,{seconds:300});
  assert(!sellMaterial(s,'produce-crates'));
  reload(s);
}
console.log('PASS cancellation, parked cargo, multi-load purchases and blueprints, shelf delivery, bounded depot loads, exclusive equipment use and reloads');
