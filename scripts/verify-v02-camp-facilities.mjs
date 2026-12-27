import assert from 'node:assert/strict';
import {addSite,advance,advanceUntil,village} from './fixtures.mjs';
import {residentPlan} from '../web/v02/weekend/resident-decisions.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {PROJECTS,PROCESSES,enableFastNavigation,arrangeGear,packGear,pitchGear,prepareCamp,queueSanitation,restore,restingDoor,save} from '../web/v02/weekend/simulation.js';
import {basicNeeds} from '../web/v02/weekend/basic-needs.js';

const {s}=village({camp:false});
prepareCamp(s);
arrangeGear(s);
const sanitation=()=>basicNeeds(s).find(n=>n.id==='sanitation');
assert.equal(sanitation().summary,'Setting up');
assert.equal(sanitation().status,'neutral');
assert.match(sanitation().detail,/included screened latrine/);
advanceUntil(s,()=>s.people[0].unpack?.phase==='carry',{seconds:45});
const carrying=restore(save(s));
assert.match(residentPlan(carrying,carrying.people[0],PROJECTS,PROCESSES).why,/carrying/);
advanceUntil(s,()=>!s.unpack,{seconds:150});
{
  const both=restore(save(s));
  enableFastNavigation(both);
  const toilet=addSite(both,'toilet',{x:both.stock.x+5,z:both.stock.z+3});
  syncInfrastructure(both,PROJECTS);
  const read=()=>basicNeeds(both).find(n=>n.id==='sanitation');
  assert.equal(read().facilities,'1 toilet + 1 latrine');
  assert.equal(read().headline,'2 sites');
  const [one,two]=both.people;
  one.needs.bladder=two.needs.bladder=5;
  advanceUntil(both,()=>[one,two].some(p=>p.needTask?.site===toilet.id)&&[one,two].some(p=>p.needTask?.latrine!=null),{seconds:30});
  advanceUntil(both,()=>one.needs.bladder>90&&two.needs.bladder>90,{seconds:90});
  assert.equal(both.infrastructure.nodes[toilet.id].water[3],0,'a dry toilet leads urine to its soakaway');
  assert.equal(both.infrastructure.nodes[0].water[3],.3);
  both.infrastructure.nodes[0].enabled=false;
  assert.equal(read().facilities,'1 toilet');
}
const index=s.gear.findIndex(g=>g.id==='latrine');
const door=s.gear[index].site;
// go() accepts arrivals within .01 cells, including on rounded approaches.
const atDoor=r=>Math.hypot(r.x-door.x,r.z-door.z)<.01;
const tank=s.infrastructure.nodes[0];
const [a,b]=s.people;
a.needs.bladder=b.needs.bladder=5;
advanceUntil(s,()=>a.needTask?.elapsed>1,{seconds:60});
assert.equal(a.needTask.latrine,index);
assert.equal(b.needTask?.latrine,undefined);
assert.match(packGear(s,index),/free/);
assert(atDoor(a),'visitor reaches the latrine');
advanceUntil(s,()=>a.needs.bladder>90&&b.needs.bladder>90,{seconds:90});
assert.equal(tank.water[3],.6);
tank.water[3]=5;
assert.equal(queueSanitation(s,0),'');
const job=s.operations.find(op=>op.water?.service);
advanceUntil(s,()=>job.work>0,{seconds:90});
const worker=s.people.find(p=>p.operation===job.id);
assert(atDoor(worker),'collector reaches the latrine');
assert.match(packGear(s,index),/free/);
advanceUntil(s,()=>job.done,{seconds:90});
assert.equal(tank.water[3],0);

for(const r of s.people){r.energy=20;r.sleepUntil=s.time+150;}
advanceUntil(s,()=>s.people.every(p=>p.tentPhase==='inside'),{seconds:100});
assert.deepEqual(s.people.map(p=>p.restTent),[0,0,0,1,1]);
const loaded=restore(save(s));
assert(loaded);
loaded.people[0].home=101;
assert.deepEqual(restingDoor(loaded,3),loaded.gear[1].site);
assert.match(packGear(loaded,1),/empty/);
console.log('Camp facilities passed');

// A resident without a pitched bed keeps recovering past the 25-energy trigger.
{
  const {s} = village({camp:false});
  prepareCamp(s);
  const latrine = s.gear.findIndex(g => g.id === 'latrine');
  assert(pitchGear(s, latrine, {x:s.stock.x+6, z:s.stock.z+6, rotation:0}));
  const r = s.people[0];
  r.energy = 24.99;
  advance(s, {seconds:1});
  assert(r.energy > 25 && r.action === 'rest' && !r.tentPhase);
  const resumed = restore(save(s));
  for (const state of [s, resumed]) advance(state, {seconds:1});
  assert.equal(resumed.people[0].action, 'rest');
  assert.equal(resumed.people[0].energy, r.energy, 'reloading must not interrupt outdoor rest');
}
