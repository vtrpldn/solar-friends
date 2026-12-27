import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {PROJECTS,MATERIALS,save,restore} from '../web/v02/weekend/simulation.js';
import {upkeep,upkeepStep,performUpkeep} from '../web/v02/weekend/asset-upkeep.js';

const {s,sites:[blocked,open]}=village({buildings:['shed','workshop'],materials:{tools:1,hardware:1}});
blocked.condition=open.condition=60;
upkeepStep(s,PROJECTS,.1);
const u=upkeep(s);
const [first,second]=u.jobs;
const worker=s.people[0];
const service=()=>performUpkeep(s,worker,.1,()=>true,(_,id,n)=>{s.materials[id]+=n;},MATERIALS,null,null,
  (_,r,p)=>p===blocked?null:{x:p.x-1,z:p.z});
service();
assert.match(first.status,/accessible/);
for(let i=0;i<10;i++)service();
assert.equal(first.partsPaid,false);
assert.ok(second.work>0);
assert.ok(restore(save(s)));
