// One drive to town covers every errand the village has at the time.
import assert from 'node:assert/strict';
import {village,advance,advanceUntil,HOUR} from './fixtures.mjs';
import {MATERIALS,PROCESSES,PROJECTS,supplyRun,materialCount,save,restore,restoreWithReason,storageCapacity} from '../web/v02/weekend/simulation.js';
import {pickupFare,transportCost,openTrip} from '../web/v02/weekend/physical-trade.js';
import {inventoryOwnership} from '../web/v02/weekend/economy-inventory.js';
import {seedId} from '../web/v02/weekend/crops.js';
import {activeTrips} from '../web/v02/weekend/trip-state.js';

const seeds=['corn','beans','cassava','lettuce','tomato','squash'].map(seedId).filter(id=>MATERIALS[id]?.quantity).slice(0,3);
assert(seeds.length>=2);
const start=()=>{
  const {s}=village({seed:2,emergencyFood:false,money:5000,buildings:['kitchen']});
  delete s.opening;s.naturalLandVersion=s.gatheringLandVersion=s.seedlingLandVersion=1;
  for(const r of s.people){for(const k in r.needs)r.needs[k]=96;r.energy=95;}
  for(const id of seeds)s.materials[id]=0;
  return s;
};
{
  const s=start(),[a,b,c]=seeds;
  assert.equal(pickupFare(s,b,MATERIALS),transportCost(s));
  assert(supplyRun(s,a));
  const paid=s.money;
  assert.equal(pickupFare(s,b,MATERIALS),0,'no second fuel charge');
  assert(supplyRun(s,b));
  assert(!s.secondTrip,'the second kind of seed does not need a second car');
  assert.equal(Math.round((paid-s.money)*100),Math.round(MATERIALS[b].price*100));
  // Still possible while the driver is in town, not once they head home.
  advanceUntil(s,()=>s.trip.phase==='away',{seconds:2*HOUR,message:'reach town'});
  if(c)assert(supplyRun(s,c));
  const {rows}=inventoryOwnership(s,PROJECTS,PROCESSES,MATERIALS);
  assert.equal(rows[b].transit,MATERIALS[b].quantity);
  const {state,reason}=restoreWithReason(save(s));assert(state,reason);
  advanceUntil(s,()=>s.trip.phase==='inbound',{seconds:4*HOUR,message:'drive home'});
  assert(!openTrip(s,a,MATERIALS));
  const bad=JSON.parse(save(s));bad.trip.also=[{id:'nothing',n:1}];assert.equal(restore(JSON.stringify(bad)),null);
  const before=Object.fromEntries(seeds.map(id=>[id,materialCount(s,id)]));
  // Reload in the middle of unloading as well.
  advanceUntil(s,()=>materialCount(s,a)>before[a],{seconds:2*HOUR,message:'unload the first item'});
  assert(restore(save(s)));
  advanceUntil(s,()=>!activeTrips(s).length,{seconds:2*HOUR,message:'unload everything'});
  for(const id of [a,b,...(c?[c]:[])])assert.equal(materialCount(s,id),before[id]+MATERIALS[id].quantity,id);
  assert(storageCapacity(s)>0);
}
{ // Food keeps its own trip: it is dated and has its own budget.
  const s=start();assert(supplyRun(s,seeds[0]));
  assert(!openTrip(s,'food',MATERIALS));
}
console.log('PASS seeds and parts share a drive, once paid, counted in transit, unloaded in turn and saved');
