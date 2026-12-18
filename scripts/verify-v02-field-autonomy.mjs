import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {harvestYield,harvestExpired,CROPS} from '../web/v02/weekend/cultivation.js';
import {queueBedJob,holdInGround,planField,save,restoreWithReason,tick,MATERIALS} from '../web/v02/weekend/simulation.js';
import {setOutsideWork} from '../web/v02/weekend/outside-work.js';

const mixed={crops:['greens','beans'],rotation:'alternate'};
function reload(s) {
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  return state;
}
function place(s,plan=mixed,size=[2,2],rotation=0) {
  assert.equal(planField(s,35,24,size,rotation,plan),'');
  return s.projects.at(-1);
}

{
  const {s}=village({seed:0,camp:'clearing'});
  s.nextFoodCheck=500;
  const before=save(s);
  for(const plan of [null,{}, {crops:['__proto__']},{crops:['beans'],rotation:'alternate'},
      {...mixed,crops:['corn','corn']},{...mixed,irrigation:0},{...mixed,autoBuy:'off'}]){
    assert.match(planField(s,35,24,[2,2],0,plan),/planting plan/);
    assert.equal(save(s),before,'invalid plans never consume an ID or place a field');
  }
  const field=place(s,mixed,[3,3],1);
  const beds=field.cultivation.beds;
  assert.deepEqual(beds.map(b=>b.crop),['greens','greens','beans','beans','greens','greens']);
  assert.deepEqual(beds.map(b=>b.rotation),['beans','beans','greens','greens','beans','beans']);
  assert(beds.every(b=>b.stage==='unprepared' && b.irrigation));
  tick(s,.1);
  assert(s.operations.some(o=>o.site===field.id && o.farm?.action==='prepare'));
  advanceUntil(s,()=>beds.every(b=>b.stage==='growing' && b.irrigated>0),{
    seconds:1800,dt:.5,message:'both crops planted and watered without manual tasks',
  });
  for(const id of ['greens_seed','beans_seed']){
    assert.equal(s.suppliers[id].units,MATERIALS[id].quantity,'one pack per crop');
  }
  assert.deepEqual(reload(s).projects.find(p=>p.id===field.id).cultivation.beds,beds);
}

{
  const {s}=village({seed:0,camp:'clearing',emergencyFood:false});
  const field=place(s,{...mixed,autoBuy:false,irrigation:false});
  const beds=field.cultivation.beds;
  advance(s,{seconds:300,dt:.5});
  assert(beds.every(b=>!b.irrigation && b.stage==='prepared'));
  assert(!s.suppliers?.greens_seed && !s.suppliers?.beans_seed);
  field.autoBuyInputs=true;
  advanceUntil(s,()=>beds.every(b=>b.stage==='growing'),{seconds:1200,dt:.5});
  assert(!s.operations.some(o=>o.site===field.id && o.water));
  // Exercise depleted soil and a failed bed without waiting for a drought.
  // Residents still have to order compost, clear, prepare, plant and tend.
  beds[0].fertility=.5;
  beds[1].stage='failed';
  const first=beds[1].plantedAt;
  advanceUntil(s,()=>beds[0].amendmentAppliedKg>0 && beds[1].plantedAt>first,{
    seconds:2*DAY,dt:.5,message:'compost applied and failed planting replaced',
  });
  assert.equal(s.suppliers.compost.units,MATERIALS.compost.quantity);
  assert.equal(beds[1].crop,'beans','a failed crop does not advance the rotation');
  reload(s);
}

{
  const {s}=village({seed:0,sandbox:true});
  const field=place(s,{crops:['cassava','greens'],rotation:'rest'});
  const beds=field.cultivation.beds;
  advanceUntil(s,()=>beds.every(b=>b.stage==='harvestable'),{dt:.5});
  advance(s,{seconds:4*HOUR,dt:.5});
  assert(beds.every(b=>b.stage==='harvestable' && !b.exportedKg),'instant crops stand before picking');
  assert(!s.operations.some(o=>o.site===field.id && o.water),'sandbox beds consume no irrigation');
  assert(!s.suppliers?.cassava_seed,'sandbox uses unlimited stores');
  advanceUntil(s,()=>beds.every(b=>b.stage==='harvested' && b.exportedKg>0),{
    seconds:2*DAY,dt:.5,message:'automatic harvest even with unlimited cassava in storage',
  });
  advance(s,{seconds:100,dt:.5});
  assert(!s.operations.some(o=>o.site===field.id && !o.done && o.farm?.action==='prepare'));
  reload(s);
}
console.log('PASS field plan validation, row orientation, automatic planting, supplies, irrigation, soil care, recovery and sandbox harvest');

// Instant ripening must not tie up the village with repeated harvests.
{
  const {s,sites:[orchard]}=village({seed:0,sandbox:true,buildings:[{key:'orchard',x:50,z:50}]});
  const field=place(s);
  advanceUntil(s,()=>field.cultivation.beds.every(b=>b.sandboxHarvestAt)&&orchard.harvestCount,
    {seconds:4*DAY,dt:1,message:'first harvest delivered and mixed beds replanted'});
  const initial=field.cultivation.beds.map(b=>b.exportedKg);
  assert(initial.every(kg=>kg>0));
  advance(s,{seconds:2*DAY,dt:1});
  assert.equal(orchard.harvestCount,1,'orchards wait for the next crop too');
  assert.deepEqual(field.cultivation.beds.map(b=>b.exportedKg),initial);
  assert(!s.operations.some(op=>!op.done&&(op.farm||op.recipe==='fruit')));
  const loaded=reload(s);
  const beds=loaded.projects.find(p=>p.id===field.id).cultivation.beds;
  for(const b of beds){
    const due=b.ripeAt+CROPS[b.crop].days*DAY;
    assert(holdInGround({...loaded,time:due-1},b));
    assert(!holdInGround({...loaded,time:due},b));
    assert.equal(harvestYield(b,due),harvestYield(b,loaded.time));
    assert(!harvestExpired(b,due));
  }
  assert.equal(queueBedJob(loaded,field.id,0,'harvest'),'','manual picking is still instant');
}
console.log('PASS sandbox repeat harvests respect crop timing, manual orders and save reload');

if(process.argv.includes('--season')){
  const {s}=village({seed:0,camp:'clearing'});
  for(const person of s.people.slice(0,2)) setOutsideWork(s,person,true);
  const field=place(s);
  const beds=field.cultivation.beds;
  advanceUntil(s,()=>beds.every(b=>b.stage==='growing' && b.exportedKg>0),{
    seconds:90*DAY,dt:1,message:'harvest both rows, rotate and plant again',
  });
  assert.deepEqual(beds.map(b=>b.crop),['beans','greens']);
  assert(beds.every(b=>b.irrigated>0));
  // This campsite has no kitchen. Every kilogram harvested should reach
  // the market without a player order, even after the rows swap crops.
  const sold=id=>(s.trade?.orders||[]).filter(o=>o.surplus && o.status==='sold' && o.material===id)
    .reduce((sum,o)=>sum+o.quantity,0);
  advanceUntil(s,()=>sold('greens')===beds[0].exportedKg && sold('beans')===beds[1].exportedKg,{
    seconds:DAY,dt:1,message:'sell both harvests in town',
  });
  assert(!s.foodStorage.spoiled.greens && !s.foodStorage.spoiled.beans);
  reload(s);
  console.log('PASS unattended mixed field harvested, sold and replanted after',Math.ceil(s.time/DAY),'days');
}
