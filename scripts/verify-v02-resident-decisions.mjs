import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {save,restore,PROJECTS,PROCESSES} from '../web/v02/weekend/simulation.js';
import {residentPlan} from '../web/v02/weekend/resident-task.js';
import {assignmentScore,discipline,level,practise,migratePractice,SKILL_HOURS,rememberAssignment,routine,routineBonus,shiftForecast} from '../web/v02/weekend/resident-decisions.js';
import {finishConversation,conversationPartners} from '../web/v02/weekend/resident-mind.js';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {stockJob,putAway} from '../web/v02/weekend/stores.js';

{
  const {s}=village({zero:true,emergencyFood:false});
  const [r,peer]=s.people,forecast=shiftForecast(s);
  const near={id:1,key:'kitchen',x:r.x+1,z:r.z},far={...near,id:2,x:r.x+21};
  const score=(site,job,recipe)=>assignmentScore(s,r,site,job,recipe,forecast);
  assert(score(near)>score(far));
  r.job=far.id;rememberAssignment(s,r);r.job=null;
  assert(score(far)>score(near),'return to an interrupted project');
  s.time+=2*HOUR;
  assert(score(near)>score(far),'resume preference expires');
  const a={id:7,work:0},b={id:8,work:0};
  assert(score(near,a,PROCESSES.meals)>score(near,b,PROCESSES.saw_planks));
  assert.match(residentPlan(s,r,PROJECTS,PROCESSES).suggestion,/0 portions/);
  assert.equal(discipline(a,PROCESSES.preserve_greens),'preservation');
  assert.equal(discipline(a,PROCESSES.meals),'cooking');
  assert.equal(discipline({farm:{}},{}),'farming');
  assert.equal(routine({time:5*DAY+HOUR},r),'Weekend hobby');
  assert(routineBonus('Morning stretch','stretching',false)>0);
  assert(routineBonus('Lunch with friends','table',false)>0);
  assert(routineBonus('Weekend hobby','reading',true)>0);
  r.job=peer.job=42;r.action=peer.action='build';
  peer.x=r.x+1;peer.z=r.z;peer.practice={building:200*HOUR};
  practise(s,r,'building',10*HOUR);
  assert.equal(r.practice.building,15*HOUR,'an experienced crewmate teaches while working');
  peer.job=43;
  practise(s,r,'building',4*HOUR);assert.equal(level(r,'building'),0);
  practise(s,r,'building',HOUR);
  assert.equal(level(r,'building'),1,'only practice counts away from a teacher');
  assert.equal(practise(s,r,'building',9000*HOUR),1.02);
  assert.equal(r.practice.building,SKILL_HOURS[5]*HOUR);assert.equal(level(r,'building'),5);
}
{
  const {s}=village();
  const [farmer,helper]=s.people;
  // Small and large steps teach the same, and each level needs its hours.
  for(let i=1;i<=5;i++){
    practise(s,farmer,'farming',(SKILL_HOURS[i]-SKILL_HOURS[i-1])*HOUR-1);assert.equal(level(farmer,'farming'),i-1);
    practise(s,farmer,'farming',1);assert.equal(level(farmer,'farming'),i);
  }
  for(let i=0;i<20*HOUR;i++)practise(s,helper,'farming',1);
  assert.equal(level(helper,'farming'),1);
  // Practice from before skills took real hours keeps the level it had earned.
  const old=JSON.parse(save(s)),veteran=old.people[2];
  delete old.practiceVersion;for(const r of old.people)delete r.practice;
  veteran.practice={farming:1500,cooking:750};veteran.work=1500;
  const migrated=restore(JSON.stringify(old)),m=migrated.people[2];
  assert.equal(level(m,'farming'),5);assert.equal(level(m,'cooking'),2);assert(Math.abs(m.practice.cooking-580*HOUR)<1e-6);
  const again=restore(save(migrated)).people[2];
  assert.deepEqual(again.practice,m.practice,'converted once');assert.equal(again.work,m.work);
}
{
  const {s}=village();
  const [r,b,c]=s.people;
  r.practice={cooking:400};r.operation=3;rememberAssignment(s,r);r.operation=null;
  const loaded=restore(save(s));assert(loaded);
  assert.equal(loaded.people[0].practice.cooking,400);
  assert.deepEqual(loaded.people[0].resumeWork,r.resumeWork);
  r.practice.cooking=-1;assert.equal(restore(save(s)),null);
  r.practice.cooking=400;r.resumeWork.until=DAY;assert.equal(restore(save(s)),null);
  b.needs.social=17;c.needs.social=45;b.needs.fun=35;
  assert.equal(conversationPartners(s,r)[0],b);
  finishConversation(s,r,b,{kind:'support',worried:b.id,reason:'I miss the others.'});
  assert.equal(b.needs.fun,40);
  assert(b.mind.memories[0].text.includes(r.name));
}
{
  const {s,sites:[a,b,store1,store2]}=village({zero:true,food:{meals:12},buildings:['home-veranda','home-veranda','warehouse','warehouse']});
  const [r,other]=s.people;
  r.home=a.id;other.home=b.id;
  putAway(store1,PROJECTS,'meals',6);putAway(store2,PROJECTS,'meals',6);
  r.stockRun=stockJob(s,PROJECTS,r,()=>0);
  const second=stockJob(s,PROJECTS,other,()=>0);
  assert.equal(r.stockRun.to,a.id);assert.equal(second.to,b.id);
  assert.notEqual(second.from,r.stockRun.from);
}
{
  const {s,sys,sites:[kitchen]}=village({zero:true,food:{greens:8},emergencyFood:false,buildings:['kitchen']});
  sys.biogas=10;sys.nodes[kitchen.id].water[0]=sys.nodes[kitchen.id].capacity[0];
  advanceUntil(s,()=>s.people.some(r=>r.practice?.cooking>0),{seconds:900,message:'a resident acts on a low pantry'});
  assert(restore(save(s)));
}
// Early lunch must leave a full day of meals for the village. With fewer
// portions, keep those meals available for friends who need them first.
for(const [portions,automatic,hunger,eats] of [
  [20,true,65,true],[19,true,65,false],[15,true,65,false],[14,true,25,true],[14,false,65,true]
]){
  const {s}=village({time:3*HOUR,zero:true,food:{meals:[portions,[{n:portions,expires:9600}]]},emergencyFood:false});
  foodPolicy(s).automatic=automatic;
  const r=s.people[0];
  r.needs.hunger=hunger;
  advance(s,{seconds:5});
  assert.equal(r.needTask?.kind==='hunger'||!!r.needHistory?.hunger,eats,
    'lunch with '+portions+' portions at '+hunger+'% fullness and automatic management '+automatic);
}
console.log('PASS resident priorities, practice, mentoring, comfort, routines, reservations and saves');
