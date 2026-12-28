// The same rule holds wherever the player or the residents meet it: orders that were accepted can
// finish or be undone, queued work counts, and nobody leaves the village holding a job.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,prepareCamp,arrangeGear,packGear,assignHome,moveProject,removeProject,plan,supplyRun,
  placementError,storageCapacity,storedMaterials,route,save,restore} from '../web/v02/weekend/simulation.js';
import {undoRemoval,canUndoRemoval,removalLabor} from '../web/v02/weekend/building-lifecycle.js';
import {planEvent,bookFavour,cancelFavour,favourError} from '../web/v02/weekend/village-life.js';
import {farmOf,daysOwed} from '../web/v02/weekend/neighbours.js';

const base={seed:0,zero:true,wood:0,emergencyFood:false,materials:{meals:90}};

// Moving the only bridge: a destination that keeps the home connected is also accepted at the end.
{
  const {s}=village(base);
  const bridge=addSite(s,'bridge',{x:9,z:19}),home=addSite(s,'home-lane',{x:4,z:39});
  advance(s,{seconds:.2});
  let to;
  for(let z=5;z<40&&!to;z++)for(let x=4;x<14&&!to;x++)
    if((x!==9||z!==19)&&!placementError(s,'bridge',x,z,bridge.id,0))to={x,z};
  assert(to,'another crossing keeps the home reachable');
  assert.equal(moveProject(s,bridge.id,to.x,to.z,0),'');
  bridge.removal.work=bridge.removal.required-5;
  advanceUntil(s,()=>!bridge.removal,{seconds:600,message:'the bridge moves'});
  assert.deepEqual([bridge.x,bridge.z],[to.x,to.z]);
  assert(route(s,s.stock,{x:home.x+1,z:home.z+5},true));
}
// A destination taken during the work releases the crew, lets other sites go on and can be undone.
{
  const {s}=village(base);
  const a=addSite(s,'gathering',{x:40,z:39}),b=addSite(s,'gathering',{x:46,z:39});
  assert.equal(moveProject(s,a.id,50,50,0),'');
  assert(canUndoRemoval(a));
  a.removal.work=1;
  assert.match(undoRemoval(s,a.id),/move has already started/);
  a.removal.work=a.removal.required-1;
  const blocker=addSite(s,'gathering',{x:50,z:50,built:false});
  blocker.pendingMaterials={wood:1};
  assert.equal(removeProject(s,b.id,'demolish'),'');
  advanceUntil(s,()=>!s.projects.includes(b),{seconds:600,message:'the next site is dismantled'});
  assert.match(a.removal.status,/occupies/);
  assert(s.people.every(r=>r.removalJob!==a.id),'nobody waits at a blocked site');
  const loaded=restore(save(s));
  assert(loaded);
  assert.equal(undoRemoval(loaded,a.id),'');
  assert(!loaded.projects.find(p=>p.id===a.id).removal);
  s.projects=s.projects.filter(p=>p!==blocker);
  advanceUntil(s,()=>!a.removal,{seconds:600,message:'the move finishes once the ground is free'});
  assert.equal(a.x,50);
}
// Full stores hold one salvage back, not the whole queue.
{
  const {s}=village(base);
  const a=addSite(s,'gathering',{x:40,z:39}),b=addSite(s,'gathering',{x:46,z:39});
  assert.equal(removeProject(s,a.id,'salvage'),'');
  a.removal.work=a.removal.required-1;
  s.wood+=storageCapacity(s)-storedMaterials(s)+50; // meals eaten meanwhile must not make room
  assert.equal(removeProject(s,b.id,'demolish'),'','a site that returns nothing can join the queue');
  advanceUntil(s,()=>!s.projects.includes(b),{seconds:600,message:'the next site is dismantled'});
  assert(a.removal.blocked);
  s.wood-=200;
  advanceUntil(s,()=>!s.projects.includes(a),{seconds:600,message:'salvage resumes with space'});
}
// Two warehouses cannot each count on the other's shelves, nor two bridges on the other crossing.
{
  const {s}=village(base);
  const [a,b]=[40,48].map(x=>addSite(s,'warehouse',{x,z:39}));
  s.wood=1000;
  assert.equal(removeProject(s,a.id,'demolish'),'');
  assert.match(removeProject(s,b.id,'demolish'),/storage spaces/);
  assert.equal(undoRemoval(s,a.id),'');
  assert.equal(removeProject(s,b.id,'demolish'),'');
}
{
  const {s}=village(base);
  const bridge=addSite(s,'bridge',{x:9,z:19});
  addSite(s,'home-lane',{x:4,z:39});
  let to;
  for(let z=5;z<40&&!to;z++)for(let x=4;x<14&&!to;x++)if(!placementError(s,'bridge',x,z))to={x,z};
  const second=addSite(s,'bridge',to);
  assert.equal(removeProject(s,bridge.id,'demolish'),'');
  assert.match(removeProject(s,second.id,'demolish'),/only route/);
}
// Work on a part-built site follows what has been built. Walking to bed does not block a move.
{
  const {s}=village({...base,money:50000});
  assert.equal(plan(s,'house',40,39),'');
  const p=s.projects.at(-1),def=PROJECTS.house;
  assert.equal(moveProject(s,p.id,50,50,0),'');
  assert.equal(p.removal.required,30);
  assert(restore(save(s)));
  assert.equal(undoRemoval(s,p.id),'');
  assert.equal(removalLabor(def,'salvage',{work:def.work/2}),def.work*.15);
  assert.equal(removalLabor(def,'move',{work:def.work}),def.work*.2);
}
{
  const {s}=village(base);
  const home=addSite(s,'home-lane',{x:40,z:39}),r=s.people[0];
  assign(s,r,home);
  r.energy=10;
  advanceUntil(s,()=>r.restSite===home.id,{seconds:10});
  assert.equal(r.tentPhase??null,null);
  assert.equal(moveProject(s,home.id,50,50,0),'');
}
function assign(s,r,home){assert.equal(assignHome(s,r.id,home.id),'');}

function camp(options={}){
  const {s}=village({seed:42,camp:false,...options});
  prepareCamp(s);arrangeGear(s);
  return s;
}
// Packing a tent counts the beds residents would really use tonight.
{
  const s=camp();
  advanceUntil(s,()=>!s.unpack,{seconds:300});
  const tent=s.gear.findIndex(g=>g.beds===2);
  assert.match(packGear(s,tent),/Assign more/);
  const home=addSite(s,'home-shared',{x:42,z:39});
  for(const r of s.people.slice(0,4))assign(s,r,home);
  const moving=restore(save(s));
  assert.equal(moveProject(moving,home.id,52,50,0),'');
  assert.match(packGear(moving,tent),/Assign more/,'a home on the move has no beds');
  assert.equal(packGear(s,tent),'');
  const canvas=camp();
  advanceUntil(canvas,()=>!canvas.unpack,{seconds:300});
  addSite(canvas,'canvas-tent-teal',{x:40,z:39});
  assert.equal(packGear(canvas,tent),'','a finished canvas tent sleeps two');
}
// Leaving for town before picking up a load hands it to the others.
for(const leave of ['shift','drive']){
  const s=camp({money:5000});
  if(leave==='shift')s.time=DAY-HOUR+1;
  advance(s,{seconds:.2});
  let r;
  if(leave==='shift'){r=s.people.find(p=>p.unpack?.phase==='fetch');r.dayShiftBooked=true;}
  else{assert(supplyRun(s,'wood'));r=s.people.find(p=>p.action==='town');}
  const load=r.unpack.load;
  assert.equal(r.unpack.phase,'fetch');
  advanceUntil(s,()=>!s.unpack||s.unpack.delivered.includes(load),{seconds:250,message:leave+': the load reaches camp'});
  assert(r.outsideWork||r.action==='town','the traveller is still away');
}
// A booked day of help can be called off, and still has to be returned.
{
  const {s}=village(base);
  farmOf(s,'acude').owed=-1;
  const [r,other]=s.people;
  assert(bookFavour(s,r,'acude'));
  assert.match(favourError(s,other,'acude'),/already owes you 2 days, counting people on their way/);
  assert(cancelFavour(s,r));
  assert(!cancelFavour(s,r));
  assert.equal(farmOf(s,'acude').owed,-1);
  assert.equal(favourError(s,other,'acude'),'');
}
// Neighbours called out to a site without materials went home for nothing, and are owed the day.
{
  const {s}=village(base);
  const p=addSite(s,'house',{x:40,z:39,built:false});
  p.pendingMaterials={wood:1};
  assert.equal(planEvent(s,'mutirao',{site:p.id,day:5,guests:4},PROJECTS),'');
  s.time=5*DAY-2*HOUR;
  advance(s,{seconds:6*HOUR,dt:.5});
  assert.equal(daysOwed(s),4,'they gave up their day all the same');
}
console.log('PASS village rules: moves, removals, camp packing, departures and neighbours');
