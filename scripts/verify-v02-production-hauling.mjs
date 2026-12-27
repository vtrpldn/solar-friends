import assert from 'node:assert/strict';
import {productionLoad,HAND_LOAD} from '../web/v02/weekend/production-hauling.js';
import {materialMass,materialMeasure} from '../web/v02/weekend/material-measures.js';
import {orderCraft,PROJECTS,PROCESSES,tick,save,restore,enableFastNavigation,materialCount} from '../web/v02/weekend/simulation.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {inventoryOwnership} from '../web/v02/weekend/economy-inventory.js';
import {MATERIALS} from '../web/v02/weekend/simulation.js';
import {advance,advanceUntil,village} from './fixtures.mjs';
for(const items of [{logs:12},{stone:8},{wood:20,planks:12}]){
 const load=productionLoad(items);assert(materialMass(load)<=HAND_LOAD.kg);
 assert(Object.entries(load).reduce((v,[id,n])=>v+materialMeasure(id).m3*n,0)<=HAND_LOAD.m3+1e-8);
}
let {s}=village();
const site={id:s.nextId++,key:'supply-0',x:s.stock.x+6,z:s.stock.z+4,work:PROJECTS['supply-0'].work,delivered:0};
s.projects.push(site);syncInfrastructure(s,PROJECTS);
const op={id:1,site:site.id,recipe:'wood',phase:'return',work:PROCESSES.wood.work};s.operations=[op];s.nextOperation=2;
const initial=materialCount(s,'logs');let partial=false,previous=initial,legs=0;
for(let i=0;i<64000&&!s.operations[0].done;i++){
 tick(s,.1);const now=materialCount(s,'logs');
 if(now>previous){assert(now-previous<=5,'at most five 6 kg logs per journey');legs++;previous=now;}
 const job=s.operations[0];
 if(job.haulRemaining&&job.returningToSite&&!partial){
  assert.equal(now+inventoryOwnership(s,PROJECTS,PROCESSES,MATERIALS).rows.logs.processing,initial+PROCESSES.wood.output.logs);
  const loaded=restore(save(s));assert(loaded,'partially delivered batch survives reload');s=loaded;enableFastNavigation(s);partial=true;
 }
}
assert(partial);assert(s.operations[0].done);assert.equal(materialCount(s,'logs'),initial+PROCESSES.wood.output.logs);assert.equal(legs,Math.ceil(PROCESSES.wood.output.logs/5));
const invalid=JSON.parse(save(s));invalid.operations[0].haulRemaining.logs=PROCESSES.wood.output.logs+1;assert.equal(restore(JSON.stringify(invalid)),null);
console.log('PASS bounded hand loads, physical timber trips, partial-load ownership, reload and exact settlement');

// A larger food harvest keeps its original expiry across partial deliveries.
const {s:food}=village({seed:43,emergencyFood:false});
const greenhouse={id:food.nextId++,key:'greenhouse',x:food.stock.x+6,z:food.stock.z+4,work:PROJECTS.greenhouse.work,delivered:0};food.projects.push(greenhouse);syncInfrastructure(food,PROJECTS);
const expiry=food.time+9600,foodJob={id:1,site:greenhouse.id,recipe:'greenhouse',phase:'return',work:PROCESSES.greenhouse.work,foodOutput:{food:[{n:48,expires:expiry}]}};food.operations=[foodJob];food.nextOperation=2;
let split=false;for(let i=0;i<64000&&!foodJob.done;i++){tick(food,.1);if(foodJob.returningToSite){split=true;assert(restore(save(food)));}}
assert(split&&foodJob.done);assert(food.foodStorage.lots.food.some(l=>l.expires===expiry));
assert.equal(foodJob.foodOutput.food.length,0,'delivered lots are not retained in the producer');
console.log('PASS multi-load food harvest retains age and restores between deliveries');

// A workshop return starts one tick before the worker actually lifts the item.
// Check that transition, the lifting animation and a walk already in progress.
for(const item of ['garden-tools','bucket']){
  const {s,sites:[bench]}=village({seed:0,zero:true,wood:12,emergencyFood:false,
    materials:{meals:60,'carpentry-tools':1,tool_heads:1,planks:6,hardware:5},
    buildings:[{key:'supply-5',x:40,z:39}]});
  s.autoCraft=false;
  const recipe='craft_'+item;
  assert.equal(orderCraft(s,bench.id,recipe,1,false),'');
  const operation=state=>state.operations.find(o=>o.recipe===recipe);
  advanceUntil(s,()=>operation(s)?.phase==='return',{seconds:800});
  const worker=s.people.find(r=>r.operation===operation(s).id);
  assert(worker&&!worker.cargo);
  const saves=[save(s)];
  advance(s,{seconds:.1});
  assert(worker.cargo&&worker.handling?.lifting);
  saves.push(save(s));
  advance(s,{seconds:20});
  assert(worker.cargo&&worker.walk.length>2);
  saves.push(save(s));
  advanceUntil(s,()=>operation(s).done,{seconds:300});
  for(const [index,data] of saves.entries()){
    const copy=restore(data);assert(copy);enableFastNavigation(copy);
    const job=operation(copy),jobStart=copy.time;
    advanceUntil(copy,()=>{
      if(job.done)return true;
      const owners=copy.people.filter(r=>r.operation===job.id);
      assert.deepEqual(owners.map(r=>r.id),[worker.id]);
      assert.equal(owners[0].cargo,index!==0||copy.time>jobStart);
      assert.equal(copy.materials[item],0);
      return false;
    },{seconds:300});
    // After the third bucket save, Cauã crosses the path and Bento yields.
    // The first run of the garden tools waits a second for a passer-by; its three
    // reloads agree with each other.
    const crossing=item==='bucket'&&index===2;
    assert(Math.abs(copy.time-s.time)<=(crossing?.5:item==='garden-tools'?1.000001:.100001),'return time including pedestrian delay');
    assert.equal(copy.materials[item],1);
    assert(restore(save(copy)));
  }
}
console.log('PASS workshop carrier, cargo, delivery time and inventory across three reload points');
