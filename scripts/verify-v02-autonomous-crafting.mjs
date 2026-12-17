import assert from 'node:assert/strict';
import {village,advanceUntil,addSite} from './fixtures.mjs';
import {save,restore,enableFastNavigation,queueProduction,orderCraft,residentWorkPlan,PROCESSES,PROJECTS,materialCount} from '../web/v02/weekend/simulation.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {EQUIPMENT_LIFE,equipmentState} from '../web/v02/weekend/equipment.js';
import {villageCraftNeeds} from '../web/v02/weekend/craft-needs.js';
function fixture(materials={},keys=[]){
  const {s,sites:[bench]}=village({sandbox:true,story:true,zero:true,wood:12,emergencyFood:false,
    materials:{meals:60,'carpentry-tools':1,...materials},
    buildings:['supply-5',...keys].map((key,i)=>({key,x:40+i*5,z:39}))});
  return {s,bench};
}
const wait=(s,test,message)=>advanceUntil(s,test,{seconds:7200,dt:.5,message});
const needs=s=>villageCraftNeeds(s,PROCESSES,PROJECTS,materialCount).needs;
{
  const {s,bench}=fixture({planks:5,hardware:3,tool_heads:1,plumbing:1});
  assert(!needs(s).has('craft_garden-tools'));
  addSite(s,'garden',{x:46,z:39});syncInfrastructure(s,PROJECTS);
  assert.equal(residentWorkPlan(s,bench).recipe,'craft_garden-tools');
  wait(s,()=>s.materials['garden-tools']===1,'first hoe');
  wait(s,()=>s.materials['watering-can']===1,'irrigation can');
  wait(s,()=>s.materials['produce-crates']===1,'harvest crate');
  for(const key of ['garden-tools','watering-can','produce-crates']){
    const jobs=s.operations.filter(o=>o.recipe==='craft_'+key);
    assert.equal(jobs.length,1,key);
    assert(jobs[0].auto && jobs[0].craftReason);
  }
}
{
  const {s,bench}=fixture({bucket:1,hardware:1,offcuts:1});
  equipmentState(s).wear.bucket=.81*EQUIPMENT_LIFE;
  assert.equal(residentWorkPlan(s,bench).recipe,'craft_repair_supplies');
  wait(s,()=>s.operations?.some(o=>o.recipe==='repair_bucket'),'resident queues preventive repair');
  const loaded=restore(save(s));assert(loaded);enableFastNavigation(loaded);
  wait(loaded,()=>loaded.equipment.wear.bucket===0,'preventive repair');
  assert.equal(loaded.materials.bucket,1);
  assert.equal(loaded.materials.repair_supplies,1);
}
{
  const {s,bench}=fixture({tool_heads:1,offcuts:1,hardware:1});
  assert.equal(queueProduction(s,bench.id,'craft_garden-tools'),'');
  const job=s.operations[0];
  wait(s,()=>job.work>5,'start handle');
  equipmentState(s).wear['carpentry-tools']=EQUIPMENT_LIFE;
  delete s.equipment.loans[job.crafter];
  const paused=job.work;
  wait(s,()=>s.operations.some(o=>!o.done && o.recipe==='repair_carpentry-tools'),'tool repair at sole bench');
  assert.equal(job.work,paused);
  const restored=restore(save(s));assert(restored);enableFastNavigation(restored);
  wait(restored,()=>restored.operations.find(o=>o.id===job.id).done,'resuming after emergency repair across a save');
  assert.equal(restored.materials['garden-tools'],1);
  wait(s,()=>job.done,'repair at sole bench and resume original batch');
  assert(s.operations?.some(o=>o.recipe==='repair_carpentry-tools' && o.done));
  assert.equal(s.materials['garden-tools'],1);
}
{
  const {s,bench}=fixture({planks:2,hardware:1,repair_supplies:2,bucket:1},['orchard']);
  s.autoCraft=false;
  assert(!residentWorkPlan(s,bench).recipe?.startsWith('craft_'));
  assert.equal(restore(save(s)).autoCraft,false);
  s.autoCraft=true;
  s.trip={material:'produce-crates',quantity:1};
  assert(!needs(s).has('craft_produce-crates'));
  s.trip=null;
  assert.equal(orderCraft(s,bench.id,'craft_bucket',2,false),'');
  assert(!needs(s).has('craft_bucket'));
  assert(!villageCraftNeeds(s,PROCESSES,PROJECTS,materialCount).spare('planks',1));
  equipmentState(s).wear.bucket=.9*EQUIPMENT_LIFE;
  s.equipment.loans.iara={item:'bucket',task:'op:1'};
  assert(!needs(s).has('repair_bucket'));
}
{
  const {s}=fixture({bamboo:1,fibre:3});
  s.industry={active:true,key:'garden',route:'local',design:{},orders:{}};
  wait(s,()=>s.materials.trellis===1,'local garden plan from raw ingredients');
  assert.equal(s.operations.filter(o=>o.recipe==='craft_trellis').length,1);
}
{
  const {s}=fixture({bamboo:6,planks:8,hardware:3},['supply-5','orchard']);
  wait(s,()=>s.operations?.some(o=>o.recipe==='craft_harvest-basket'),'prepare for fruit picking');
  assert.equal(s.operations.filter(o=>o.recipe==='craft_harvest-basket').length,1,'two benches count each other’s work');
}
console.log('PASS demand-based tools, repair packs, wear, interrupted work, stock protection and local components');
