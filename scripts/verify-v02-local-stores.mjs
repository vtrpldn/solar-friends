import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {foodReserve,foodStorageStep} from '../web/v02/weekend/food-storage.js';
import {pantryForecast} from "../web/v02/weekend/food-planning.js";
import {queueProduction,assignHome,PROJECTS,PROCESSES,MATERIALS,save,restoreWithReason,restore} from '../web/v02/weekend/simulation.js';
import {inventoryOwnership} from '../web/v02/weekend/economy-inventory.js';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {putAway,receivingStock} from '../web/v02/weekend/stores.js';
import {animateResident,createResident} from '../web/v02/residents/rig.js';

const {s,sites:[home,shop,warehouse]}=village({seed:0,emergencyFood:false,zero:true,food:{meals:[20,[{n:20,expires:9600}]]},wood:0,
  materials:{hardware:6,stone:2},buildings:['home-veranda','workshop','warehouse']});
foodPolicy(s).automatic=false;
assert.equal(assignHome(s,s.people[0].id,home.id),'');
assert.equal(putAway(warehouse,PROJECTS,'meals',20),20);
assert.equal(putAway(home,PROJECTS,'hardware',1),0);
advanceUntil(s,()=>s.people.some(r=>r.stockRun?.picked),{seconds:300,message:'collecting meals'});
const runner=s.people.find(r=>r.stockRun?.picked);
assert.equal(runner.stockRun.from,warehouse.id);
assert.equal(runner.stockRun.to,home.id);
assert(runner.handling.lifting);
const {available,transit}=inventoryOwnership(s,PROJECTS,PROCESSES,MATERIALS).rows.meals;
assert.equal(available+transit,20);
assert.equal(transit,3);
assert.equal(foodReserve(s),20);
assert.equal(pantryForecast(s).served,20);
const spoil=restore(save(s));
const carrier=spoil.people.find(r=>r.stockRun);
carrier.stockRun.lots[0].expires=spoil.time;
foodStorageStep(spoil,PROCESSES,MATERIALS);
assert.equal(foodReserve(spoil),17);
assert(!carrier.cargo && !carrier.stockRun);
const clone=restoreWithReason(save(s));
assert(clone.state,clone.reason);
const resumed=clone.state.people.find(r=>r.stockRun);
assert(resumed.cargo);
advanceUntil(clone.state,()=>!resumed.stockRun,{seconds:120,message:'stocking pantry after reload'});
assert.equal(clone.state.projects.find(p=>p.id===home.id).stores.meals,3);
assert.equal(clone.state.materials.meals,20);
assert.equal(resumed.handling.lifting,false);
const occupant=clone.state.people[0];
occupant.needs.hunger=5;
advanceUntil(clone.state,()=>occupant.needTask?.kind==='hunger',{seconds:40,message:'choosing pantry'});
assert.equal(occupant.needTask.shelf,home.id);
advanceUntil(clone.state,()=>occupant.needs.hunger>80,{seconds:120,message:'eating from home'});
assert.equal(clone.state.projects.find(p=>p.id===home.id).stores.meals,2);
home.storagePaused=true;
advanceUntil(s,()=>!runner.stockRun,{seconds:120,message:'returning a diverted load'});
assert.equal(receivingStock(s,PROJECTS).meals,3);
assert(!home.stores);
advanceUntil(s,()=>shop.stores?.hardware===6,{seconds:200,message:'filling workshop racks'});
assert.equal(receivingStock(s,PROJECTS).hardware,0);
assert(restore(save(s)));
shop.stores.hardware++;
assert.equal(restore(save(s)),null,'shelves cannot duplicate stock');

const {s:craft,sites:[rack,bench]}=village({seed:0,zero:true,materials:{logs:8},buildings:['workshop','supply-5']});
putAway(rack,PROJECTS,'logs',8);
assert.equal(queueProduction(craft,bench.id,'saw_timber'),'');
assert.deepEqual(craft.operations.at(-1).pickups,[rack.id]);
assert.equal(rack.stores.logs,2);
assert(restore(save(craft)));

const {rig}=createResident('iara');
for(const action of ['idle','pickup','carry-walk','put-down','idle']){
  for(let frame=0;frame<=60;frame++){
    const y=rig.hips.position.y,scale=rig.cargo.visible?rig.cargo.scale.x:0;
    animateResident(rig,action,frame/60,1/60);
    if(frame||action!=='idle'){
      assert(Math.abs(y-rig.hips.position.y)<.05,action+' hip continuity');
      assert(Math.abs(scale-(rig.cargo.visible?rig.cargo.scale.x:0))<.15,action+' crate continuity');
    }
    if(action==='carry-walk')assert(rig.cargo.visible);
  }
}
assert(!rig.cargo.visible);
console.log('PASS shelf transfers, mid-trip restore, paused intake, conservation and smooth handoffs');
