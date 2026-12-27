// The player's resident works, carries and talks through the ordinary simulation steps.
import assert from "node:assert/strict";
import {village,addSite,advance,DAY} from "./fixtures.mjs";
import {createWeekend,chooseCamp,beginWalk,endWalk,walkBy,jobsInReach,takeUpWork,leaveWork,talkTo,talkBlocker,act,workStep,carryingLoad,walkSegmentClear,removeProject,save,restore,enableFastNavigation,PROJECTS} from "../web/v02/weekend/simulation.js";
import {chosenWork} from "../web/v02/weekend/resident-control.js";

const quiet=s=>{delete s.unpack;for(const r of s.people)delete r.unpack;};
// Stand in for the player: step to wherever the job wants them and press the key.
function playOut(s,r,until,seconds=900){
  let presses=0;
  for(let i=0;i<seconds*10;i++){
    if(until())return presses;
    const w=workStep(s,r);
    if(!w)return presses;
    if(w.goal&&!w.inReach){assert(walkSegmentClear(s,w.goal,w.goal),"the job asks for a place someone can stand");Object.assign(r,w.goal);}
    else if(w.inReach&&!w.acting){act(s,r);presses++;}
    advance(s,{seconds:.1});
    if(r.energy<40)r.energy=80;
  }
  assert(until(),"timed out: "+JSON.stringify({...workStep(s,r),thing:0}));
  return presses;
}
const pick=(s,r,test)=>{const job=jobsInReach(s,r).find(test);assert(job,"offers "+jobsInReach(s,r).map(j=>j.label));return job;};

{ // Building: fetch, carry, set down, build.
  const {s,sites:[site]}=village({buildings:[{key:"gathering",x:40,z:39,built:false}]});quiet(s);
  const r=s.people[0];
  for(const other of s.people.slice(1))other.energy=6;
  Object.assign(r,{x:38.7,z:39.3});
  assert.deepEqual(jobsInReach(s,r).map(j=>j.kind),["project"]);
  assert(beginWalk(s,r));
  assert.equal(takeUpWork(s,r,pick(s,r,j=>j.kind==="project")),"");
  advance(s,{seconds:5});
  assert.equal(site.delivered,0,"nothing moves by itself");
  assert.equal(r.x,38.7,"the simulation never moves the player");
  assert.equal(workStep(s,r).step,"Pick up a load");
  playOut(s,r,()=>carryingLoad(r));
  assert(carryingLoad(r));
  assert(leaveWork(s,r),"a load in hand has to be set down first");
  // The save keeps an ordinary resident with an ordinary load, who finishes the job alone.
  const loaded=restore(save(s));assert(loaded);enableFastNavigation(loaded);
  assert.equal(chosenWork(loaded.people[0]),undefined);
  assert(advance(loaded,{seconds:200,until:()=>loaded.projects.find(p=>p.id===site.id).delivered>0}),"a reloaded resident delivers it");
  const presses=playOut(s,r,()=>site.work>=PROJECTS.gathering.work,3000);
  assert(presses>=2);
  advance(s,{seconds:.2});
  assert.equal(chosenWork(r),undefined,"a finished job lets go");
  assert(restore(save(s)));
}
{ // Walking off mid-build stops the work; another job is never picked up in its place.
  const {s,sites:[site]}=village({buildings:[{key:"gathering",x:40,z:39,built:false},{key:"gathering",x:52,z:39,built:false}]});quiet(s);
  const r=s.people[0];site.delivered=99;
  for(const other of s.people.slice(1))other.energy=6;
  Object.assign(r,{x:38.7,z:39.3});beginWalk(s,r);
  takeUpWork(s,r,pick(s,r,j=>j.thing===site));
  playOut(s,r,()=>site.work>1);
  const at=site.work;
  assert(at<=2,"work goes no faster than a resident's");
  Object.assign(r,{x:36,z:44});advance(s,{seconds:3});
  assert.equal(site.work,at);
  assert.equal(workStep(s,r).acting,false);
  assert.equal(r.job,site.id);
  assert.equal(leaveWork(s,r),"");
  assert.equal(r.job,null);
}
{ // Taking a building apart, after hours and while tired.
  const {s,sites:[site]}=village({buildings:[{key:"gathering",x:40,z:39}]});quiet(s);
  assert.equal(removeProject(s,site.id,"demolish"),"");
  s.opening.complete=true;
  const r=s.people[0];
  for(const other of s.people.slice(1))other.energy=6;
  Object.assign(r,{x:38.7,z:39.3});beginWalk(s,r);
  takeUpWork(s,r,pick(s,r,j=>j.kind==="removal"));
  const noon=s.time;s.time=DAY/2;advance(s,{seconds:1});
  assert.match(workStep(s,r).note,/stopped for the day/);
  s.time=noon;r.energy=20;advance(s,{seconds:.2});
  assert.match(workStep(s,r).note,/too tired/);
  r.energy=90;
  playOut(s,r,()=>!s.projects.includes(site));
  advance(s,{seconds:.2});
  assert.equal(chosenWork(r),undefined);
}
{ // Stores work: a water round and a workshop batch run whole through the same steps.
  const {s,sites:[tank]}=village({buildings:[{key:"water",x:40,z:39}],emergencyFood:false});quiet(s);
  const r=s.people[0];
  for(const other of s.people.slice(1))other.energy=6;
  const node=s.infrastructure.nodes[tank.id];node.water[0]=0;
  s.operations=[{id:s.nextId++,site:tank.id,work:0,phase:"pickup",status:"Queued",water:{from:-1,to:tank.id,kind:"fresh",amount:0}}];
  Object.assign(r,{x:38.7,z:39.3});beginWalk(s,r);
  const op=s.operations[0];
  assert.equal(takeUpWork(s,r,pick(s,r,j=>j.thing===op)),"");
  playOut(s,r,()=>op.done);
  assert(node.water[0]>0,"the carried water is in the tank");
}
{ // A batch begun by the village: supplies in, work, produce back to the stores.
  const {s,sites:[kitchen]}=village({buildings:[{key:"kitchen",x:40,z:39}],materials:{food:40},sandbox:false});quiet(s);
  const node=s.infrastructure.nodes[kitchen.id];node.water[0]=node.capacity[0];node.water[2]=0;
  const cook=()=>s.operations?.find(o=>o.site===kitchen.id&&!o.water&&!o.done);
  assert(advance(s,{seconds:DAY,until:()=>cook()&&s.people.every(p=>p.operation!==cook().id)||s.people.some(p=>cook()&&p.operation===cook().id)}),"the kitchen has an order");
  const op=cook(),r=s.people.find(p=>p.operation===op.id)||s.people[0];
  Object.assign(r,{x:38.7,z:39.3,energy:90,needTask:null,downtime:null,tentPhase:null,sleepUntil:null});
  assert(beginWalk(s,r));
  if(!chosenWork(r))assert.equal(takeUpWork(s,r,pick(s,r,j=>j.thing===op)),"");
  for(const other of s.people)if(other!==r)other.energy=6;
  playOut(s,r,()=>op.done||!s.operations.includes(op),1500);
  assert(!carryingLoad(r));
  assert(restore(save(s)));
}
{ // Feeding the hens: fodder from the stores, water from the trough.
  const {s,sites:[coop]}=village({buildings:[{key:"coop",x:40,z:39}],emergencyFood:false});quiet(s);
  s.infrastructure.nodes[coop.id].water[0]=20;
  Object.assign(s.materials,{fodder:30,feed:30});
  assert(advance(s,{seconds:DAY,until:()=>s.upkeep?.jobs.some(j=>j.care&&!j.done)}),"the hens need feeding");
  const job=s.upkeep.jobs.find(j=>j.care&&!j.done);
  const r=s.people[0];
  for(const other of s.people.slice(1)){other.energy=6;other.action="idle";}
  Object.assign(r,{x:38.7,z:39.3,energy:90,needTask:null,downtime:null,tentPhase:null,sleepUntil:null,action:"idle",cargo:false,operation:null,job:null});
  assert(beginWalk(s,r));
  assert.equal(takeUpWork(s,r,pick(s,r,j=>j.thing===job)),"");
  playOut(s,r,()=>job.done,400);
  assert(coop.animalCare.feed>0);
}
{ // Conversation: same talk, same standing between friends; walking off ends it.
  const {s}=village();quiet(s);
  const [r,friend]=s.people;
  Object.assign(r,{x:44,z:44});Object.assign(friend,{x:45.4,z:44,energy:80});
  friend.job=friend.operation=null;friend.walk=[];
  friend.needs.social=95;
  assert(beginWalk(s,r));
  assert.match(talkTo(s,r,friend),/plenty of company/);
  friend.needs.social=60;friend.needs.hunger=20;
  assert.match(talkBlocker(s,r,friend),/break/);
  friend.needs.hunger=80;
  const before=r.friendships?.[friend.id]||0;
  assert.equal(talkTo(s,r,friend),"");
  assert(restore(save(s)));
  assert(advance(s,{seconds:60,until:()=>!chosenWork(r)}));
  assert(r.friendships[friend.id]>before);
  assert(friend.friendships[r.id]>0);
  assert(r.x===44&&r.z===44);
  r.mind.quietUntil=friend.mind.quietUntil=0;friend.needs.social=50;friend.job=friend.operation=null;friend.cargo=false;friend.needTask=null;
  Object.assign(friend,{x:45.4,z:44});
  const standing=r.friendships[friend.id];
  assert.equal(talkTo(s,r,friend),"");
  advance(s,{seconds:2});
  for(let i=0;i<30;i++)walkBy(s,r,-.12,0);
  advance(s,{seconds:.2});
  assert.equal(chosenWork(r),undefined);
  assert.equal(friend.needTask?.kind==="social",false);
  assert.equal(r.friendships[friend.id],standing);
}
{ // Camp gear at the very start, begun by the resident and finished by the player.
  const s=createWeekend(42);
  assert(chooseCamp(s,"entrance",{unpack:true}));enableFastNavigation(s);
  advance(s,{seconds:3});
  const r=s.people.find(p=>p.unpack);assert(r);
  assert(beginWalk(s,r));
  assert.equal(workStep(s,r).kind,"unpack");
  const delivered=s.unpack.delivered.length;
  playOut(s,r,()=>carryingLoad(r));
  playOut(s,r,()=>!carryingLoad(r));
  assert(s.unpack.delivered.length>delivered);
  endWalk(r);
  assert.equal(chosenWork(r),undefined);
  assert(advance(s,{seconds:600,until:()=>!s.unpack}),"the others still finish unpacking");
}
console.log("PASS building, carrying, removal, water, camp gear and talking on foot");
