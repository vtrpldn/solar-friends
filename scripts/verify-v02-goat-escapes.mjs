// Goats get out only for a cause in the village, eat real crops and are walked home by a resident.
import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {save,restoreWithReason,enableFastNavigation,removeProject} from '../web/v02/weekend/simulation.js';
import {ensureAnimalCare,collectable} from '../web/v02/weekend/animal-care.js';
import {ensureCultivation,harvestYield} from '../web/v02/weekend/cultivation.js';
import {queueAnimalCare} from '../web/v02/weekend/asset-upkeep.js';
import {askForLatch,HUNGRY_HOURS,TIRED_KEEPER} from '../web/v02/weekend/goat-escapes.js';
import {farmAlerts} from '../web/v02/weekend/farm-alerts.js';

function farm(extra={}){
  const {s,sites:[pen,field],sys}=village({buildings:['goat_pasture',{key:'garden',x:44,z:2}],emergencyFood:false,
    materials:{fodder:12,hardware:4,meals:60},...extra});
  const a=ensureAnimalCare(s,pen,'goat_pasture'),{beds}=ensureCultivation(s,field);
  Object.assign(a,{feed:3,water:16,produced:4});
  for(const b of beds)Object.assign(b,{stage:'growing',growth:.5,standingBiomassKg:4,crop:'greens'});
  return {s,pen,a,beds,node:sys.nodes[pen.id]};
}
const reload=s=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
};

// Well fed behind a latched gate, they stay where they are all day.
{
  const {s,pen}=farm();
  advance(s,{seconds:DAY/3});
  assert.equal(pen.strays,undefined);
  assert.equal(pen.hungry,undefined);
}
// Empty troughs: not at once, but after the hours the hint gives.
{
  const {s,pen,a}=farm({materials:{fodder:0,hardware:0,meals:60}});
  const starve=()=>{a.feed=0;return !!pen.strays;};
  advance(s,{seconds:(HUNGRY_HOURS-.5)*HOUR,until:starve});
  assert.equal(pen.strays,undefined,'they wait before pushing out');
  advanceUntil(s,starve,{seconds:HOUR,message:'hungry goats leave'});
  assert.equal(pen.strays.cause,'hungry');
  assert.match(pen.strays.why,/troughs had been empty/);
}
// A gate left open by someone worn out. The goats eat, are noticed, fetched and home the same day.
{
  const {s,pen,beds,node}=farm();
  pen.animalCare.feed=0;
  node.water[0]=node.capacity[0];
  queueAnimalCare(s,pen,'goat_pasture');
  const tired=()=>{for(const r of s.people)r.energy=Math.min(r.energy,TIRED_KEEPER-1);return pen.gateOpen!==undefined||!!pen.strays;};
  advanceUntil(s,tired,{seconds:DAY/3,message:'a tired keeper leaves the gate'});
  for(const r of s.people)r.energy=90;
  advanceUntil(s,()=>pen.strays?.eaten>0,{seconds:HOUR*4,message:'they find the beds'});
  assert.equal(pen.strays.cause,'gate');
  assert.equal(collectable(pen),0,'nobody milks a goat that is not there');
  assert.match(removeProject(s,pen.id,'salvage'),/goats are home/);
  const before=beds.map(b=>b.stage);
  advanceUntil(s,()=>pen.strays.seen,{seconds:HOUR*2,message:'someone notices'});
  assert(farmAlerts(s).some(a=>a.id==='goats-out'&&a.options.siteId===pen.id));
  // The save holds in every phase of the walk.
  for(const phase of [()=>s.people.some(r=>r.errand),()=>s.people.some(r=>r.errand?.leading)]){
    advanceUntil(s,phase,{seconds:DAY/2,message:'a resident goes after them'});
    const copy=reload(s),there=copy.projects.find(p=>p.id===pen.id);
    advanceUntil(copy,()=>!there.strays,{seconds:DAY/2,message:'home after loading'});
  }
  advanceUntil(s,()=>!pen.strays,{seconds:DAY/2,message:'home again'});
  assert(!s.people.some(r=>r.errand));
  assert(beds.some(b=>b.grazed>0),'they ate something');
  const eaten=beds.find(b=>b.grazed>0);
  if(eaten.stage!=='failed'){
    Object.assign(eaten,{stage:'harvestable',growth:1,ripeAt:s.time});
    const now=harvestYield(eaten,s.time),kept=eaten.grazed;
    delete eaten.grazed;
    assert(now<=harvestYield(eaten,s.time),'the harvest is smaller');
    eaten.grazed=kept;
  }
  assert(before.length===beds.length);
  reload(s);
}
// The spring latch costs a real part and is fitted by whoever feeds them; the gate then never stays open.
{
  const {s,pen,node}=farm();
  assert.equal(askForLatch(s,pen),'');
  pen.animalCare.feed=0;node.water[0]=node.capacity[0];
  queueAnimalCare(s,pen,'goat_pasture');
  const had=s.materials.hardware;
  advanceUntil(s,()=>pen.latch===true,{seconds:DAY/2,message:'the latch is fitted'});
  assert.equal(s.materials.hardware,had-1);
  pen.animalCare.feed=0;
  queueAnimalCare(s,pen,'goat_pasture');
  advance(s,{seconds:DAY/4,until:()=>{for(const r of s.people)r.energy=Math.min(r.energy,TIRED_KEEPER-1);return s.upkeep.jobs.every(j=>j.target!==pen.id||j.done);}});
  assert.equal(pen.gateOpen,undefined);
  reload(s);
}
console.log('Goat escapes: causes, browsing, walking home, latch and saves.');
