import assert from 'node:assert/strict';
import {advanceUntil,village} from './fixtures.mjs';
import {arrangeGear,packGear,prepareCamp,queueSanitation,restore,restingDoor,save} from '../web/v02/weekend/simulation.js';
import {basicNeeds} from '../web/v02/weekend/basic-needs.js';

const {s}=village({camp:false});
prepareCamp(s);
arrangeGear(s);
const sanitation=()=>basicNeeds(s).find(n=>n.id==='sanitation');
assert.equal(sanitation().summary,'No toilet available');
advanceUntil(s,()=>!s.unpack,{seconds:150});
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
assert.equal(tank.water[3],1);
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
