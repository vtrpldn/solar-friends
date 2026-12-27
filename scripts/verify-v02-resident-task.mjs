// What residents say about their task, and the time they take for themselves.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,HOUR} from './fixtures.mjs';
import {PROJECTS,PROCESSES,requiredLoads,prioritize,save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {residentPlan} from '../web/v02/weekend/resident-task.js';
import {wearyAt} from '../web/v02/weekend/time-off.js';

const plan=(s,r)=>residentPlan(s,r,PROJECTS,PROCESSES,requiredLoads);
const setUp=()=>{
  const {s}=village({seed:2,buildings:['kitchen'],emergencyFood:false,materials:{food:200}});
  delete s.opening;
  s.naturalLandVersion=s.gatheringLandVersion=s.seedlingLandVersion=1;
  for(const r of s.people){for(const k in r.needs)r.needs[k]=96;r.energy=90;}
  return s;
};
const ready=(s,key,x,z)=>{const p=addSite(s,key,{built:false,x,z});p.delivered=requiredLoads(p);return p;};

{ // A builder gives the village's reason, what is left, and where they go after.
  const s=setUp(),court=ready(s,'volleyball-court',36,-8),pump=ready(s,'water-pump',47,4);
  for(const node of Object.values(s.infrastructure.nodes))node.water[0]=0;
  s.infrastructure.nodes[0].maintainFresh=false;s.infrastructure.nodes[0].water[0]=6;
  advanceUntil(s,()=>s.people.some(r=>r.job===pump.id&&r.action==='build'),{seconds:60,message:'someone builds the pump'});
  const builder=s.people.find(r=>r.job===pump.id&&r.action==='build');
  assert.match(plan(s,builder).why,/^Drinking water lasts about \d+ hours?\./);
  assert.match(plan(s,builder).next,/^Keep building: .* left\./);
  prioritize(s,court.id);
  advanceUntil(s,()=>s.people.some(r=>r.job===court.id),{seconds:60,message:'someone goes to the court'});
  assert.match(plan(s,s.people.find(r=>r.job===court.id)).why,/^You put this first\./);
  const r=s.people[0];
  r.needTask={kind:'hydration',label:'Drinking',elapsed:0};r.needs.hydration=31;
  assert.equal(plan(s,r).why,'I’m thirsty. Hydration is at 31%.');
}
{ // Someone worn down by work takes the day; the others carry on, and it ends once they feel restored.
  const s=setUp(),r=s.people[0];
  ready(s,'volleyball-court',36,-8);
  r.weariness=wearyAt(r)+1;
  advance(s,{seconds:3});
  assert.equal(r.offDuty,'rest');assert.equal(r.job,null);
  assert.equal(plan(s,r).why,'I’ve worked for days without much time to myself. Today is for me.');
  assert.equal(s.people.filter(p=>p.offDuty==='rest').length,1);
  assert(s.people.some(p=>p.job!=null),'the others keep building');
  const {state,reason}=restoreWithReason(save(s));assert(state,reason);
  assert.equal(state.people[0].timeOff,r.timeOff);
  const worn=r.weariness;
  advance(s,{seconds:HOUR*3});
  assert(r.weariness<worn,'leisure restores them');
}
{ // Nobody takes the day off while there is no water, and rest is never on a schedule.
  const s=setUp(),r=s.people[0];
  ready(s,'volleyball-court',36,-8);
  s.villageNeeds={next:s.time+HOUR/6,levels:{},last:{}};
  for(const id of ['water','food','kitchen','beds','toilets','washing','power','storage','company'])s.villageNeeds.levels[id]=s.villageNeeds.last[id]=id==='water'?3:0;
  r.weariness=wearyAt(r)+1;
  advance(s,{seconds:3});
  assert.equal(r.timeOff,undefined);
  for(const p of s.people.slice(1))assert(!p.timeOff,'a rested resident keeps working');
}
console.log('PASS resident task reasons, next steps, and time off taken when needed');
