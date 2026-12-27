import assert from 'node:assert/strict';
import {CAST,FOUNDERS,validRoster} from '../web/v02/residents/roster.js';
import {found} from '../web/v02/weekend/commons.js';
import {grow} from '../web/v02/weekend/friction.js';
import {PROJECTS,createWeekend,createSandbox,chooseCamp,tick,enableFastNavigation,save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {conversationFor,finishConversation} from '../web/v02/weekend/resident-mind.js';
import {PROFILES} from '../web/v02/weekend/resident-personality.js';
import {OUTSIDE_JOBS} from '../web/v02/weekend/outside-work.js';
import {COURSES} from '../web/v02/weekend/village-life.js';
import {arrivalPose,ARRIVAL_DURATION} from '../web/v02/weekend/arrival.js';
const ids=FOUNDERS.concat(CAST.slice(5).reverse());
assert.equal(ids.length,20);
for(const bad of [[],ids.slice(1),[...ids,'iara'],[...FOUNDERS,'unknown'],[...FOUNDERS,'iara']])assert(!validRoster(bad));
for(const create of [createWeekend,createSandbox])for(let n=5;n<=20;n++){
  const group=ids.slice(0,n),s=create(42,group);
  assert.deepEqual(s.people.map(r=>r.id),group);
  for(const [i,r] of s.people.entries()){
    assert(Object.values(r.needs).every(v=>v>=0&&v<=100)&&r.energy<=100);
    assert(PROJECTS[PROFILES[r.id].aspiration.key]&&OUTSIDE_JOBS[r.id].pay>0&&COURSES[r.id]);
    const pose=arrivalPose(ARRIVAL_DURATION,i);
    assert(pose.visible&&!pose.walking&&Number.isFinite(pose.x+pose.z));
  }
  const loaded=restoreWithReason(save(s));
  assert(loaded.state,loaded.reason);
  if(n!==20)continue;
  if(create===createWeekend)chooseCamp(s,'entrance');
  enableFastNavigation(s);
  for(let i=0;i<300;i++)tick(s,.1);
  for(const a of s.people)for(const b of s.people)if(a!==b){
    const script=conversationFor(s,a,b);
    assert(script.lines?.length===4 && script.lines.every(l=>typeof l==='string' && !l.includes('undefined')),a.id+' '+b.id);
  }
  finishConversation(s,s.people[19],s.people[12]);
  const restored=restoreWithReason(save(s));
  assert(restored.state,restored.reason);
  assert.deepEqual(restored.state.people[19].mind,s.people[19].mind);
  s.people[19].id='iara';
  assert(!restoreWithReason(save(s)).state);
}
console.log('PASS all roster sizes in both modes, full village ticks, 380 speaker orders and save validation');
import {village,advance,advanceUntil,DAY} from './fixtures.mjs';
import {welcomeHomes,welcomeResident,applicants,assignHome,MOVING_DAYS} from '../web/v02/weekend/simulation.js';
// Bring a booked move forward to this morning.
const arrive=s=>{for(const a of s.community.arrivals)a.day=0;tick(s,.1);};
{
  const {s,sites:[home]}=village({buildings:['home-shared']});
  assert.deepEqual(applicants(s),['joana','davi','marina']);
  assert(welcomeResident(s,'mateus',home.id));
  assert(welcomeResident(s,'joana',-1));
  assert.equal(welcomeResident(s,'joana',home.id),'');
  assert.equal(s.people.length,5,'they give notice and pack before they come');
  assert.deepEqual(s.community.arrivals,[{id:'joana',home:home.id,day:MOVING_DAYS,week:0}]);
  assert.deepEqual(applicants(s),['davi','marina']);
  assert(welcomeResident(s,'joana',home.id));
  // The bed is kept for them, also across a reload.
  assert.equal(welcomeHomes(s,'davi').length?welcomeHomes(s,'davi')[0].free:0,(PROJECTS[home.key].beds||2)-1);
  const waiting=restoreWithReason(save(s));assert(waiting.state,waiting.reason);
  assert.equal(waiting.state.community.arrivals.length,1);
  arrive(s);
  const guest=s.people.at(-1);
  assert.equal(guest.id,'joana');assert.equal(guest.home,home.id);assert.equal(s.community.arrivals.length,0);
  assert.deepEqual(applicants(s),['davi','marina']);
  assert.equal(guest.welcome.guide,'iara');
  advance(s,{seconds:10});
  const loaded=restoreWithReason(save(s));
  assert(loaded.state,loaded.reason);
  advance(loaded.state,{seconds:45});
  assert(!loaded.state.people.at(-1).welcome);
  assert.equal(loaded.state.people.at(-1).friendships.iara,grow(32,1));
  s.time=DAY*7;
  assert.deepEqual(applicants(s),['teresa','miguel','camila']);
}
// Neither participant should leave a welcome for a chat, even when lonely
// or approached by a third resident before the walk starts.
for(const id of ['iara','joana','bento']){
  const {s,sites:[home]}=village({buildings:['home-shared']});
  assert.equal(welcomeResident(s,'joana',home.id),'');arrive(s);
  const guide=s.people[0],guest=s.people.at(-1);
  s.people.find(r=>r.id===id).needs.social=5;
  tick(s,.1);
  assert.equal(guide.welcome?.guest,guest.id,id);
  assert.equal(guest.welcome?.guide,guide.id,id);
  advanceUntil(s,()=>!guest.welcome,{seconds:55,message:'Joana finishes the welcome walk'});
  assert(!guide.welcome);
  assert.equal(guide.friendships.joana,grow(32,1));
  assert.equal(guest.friendships.iara,grow(32,1));
}
// The bed is gone on the day: they ask again each week, then look elsewhere.
{
  const {s,sites:[home]}=village({buildings:['home-shared']});
  assert.equal(welcomeResident(s,'joana',home.id),'');
  home.removal={status:'planned',work:0,required:1};
  for(let i=0;i<5;i++){
    assert.equal(s.community.arrivals.length,1);assert.equal(s.people.length,5);
    s.community.arrivals[0].day=0;tick(s,.1);
  }
  assert.equal(s.community.arrivals.length,0);assert.equal(s.people.length,5);
}
// Under a village agreement they look around again on the day, and say what put them off.
{
  const {s,sites:[home]}=village({buildings:['home-shared']});
  assert.equal(welcomeResident(s,'joana',home.id),'');
  assert(found(s));
  s.materials.food=0;s.materials.meals=0;s.foodStorage=undefined;
  s.community.arrivals[0].day=0;tick(s,.1);
  assert.equal(s.people.length,5);
  assert.match(s.log.join(' '),/Joana wants to see this first\. .*day of food.*They will ask again in a week/);
}
{
  const {s,sites:[home]}=village({buildings:['home-studio']});
  s.mode='sandbox';
  assert.equal(applicants(s).length,15);
  s.infrastructure.nodes[home.id].enabled=false;
  assert.equal(welcomeResident(s,'beatriz',home.id),'','Lights off leaves a bed usable');
  s.infrastructure.nodes[home.id].enabled=true;
  for(const r of s.people.slice(0,5))assignHome(s,r.id,home.id);
  assert.equal(welcomeHomes(s,'joana').length,0);
  assert(welcomeResident(s,'joana',home.id));
}
console.log('PASS weekly letters, bed capacity, Sandbox invitations and familiar guide after save and reload');
import {prepareCamp,arrangeGear,gearError,pitchGear,packGear} from '../web/v02/weekend/simulation.js';
import {pitched,tentAt} from '../web/v02/weekend/portable-camp.js';
for(const mode of ['story','sandbox']){
  const s=mode==='sandbox'?createSandbox(42,CAST,true):prepareCamp(createWeekend(42,CAST));
  enableFastNavigation(s);
  assert.equal(s.gear.filter(g=>g.beds).length,8);
  assert.equal(s.gear.filter(g=>g.id==='latrine').length,4);
  assert(restoreWithReason(save(s)).state);
  assert(gearError(s,0,{...s.stock,rotation:0}));
  const anchor={x:s.stock.x+6,z:s.stock.z+6,rotation:0};
  assert(pitchGear(s,0,anchor));
  assert(gearError(s,1,anchor));
  advance(s,{seconds:70});
  assert.deepEqual(s.unpack.delivered,[0]);
  assert(arrangeGear(s));
  advance(s,{seconds:130});
  assert(!s.unpack);
  assert(s.people.every((_,i)=>tentAt(s,i)));
  assert(packGear(s,0));
  const i=s.gear.findIndex(g=>g.id==='chairs'),item=s.gear[i],site=item.site;
  const before=s.terrainPads.length;
  assert.equal(packGear(s,i),'');
  advance(s,{seconds:100});
  assert(item.packed&&!item.site);
  assert.equal(s.terrainPads.length,before-1);
  assert(restoreWithReason(save(s)).state);
  // Someone may have walked onto the recovered tile. Move to open ground.
  const next=[site,...Array.from({length:10},(_,k)=>({...site,x:site.x+1+k}))].find(c=>!gearError(s,i,c));
  assert(pitchGear(s,i,next));
  assert.equal(s.unpack.delivered.length,s.gear.length-1);
  advance(s,{seconds:100});
  assert(!s.unpack&&pitched(s,item));
  const moved=Array.from({length:15},(_,k)=>({...site,x:site.x+1+k,z:site.z+6})).find(c=>!gearError(s,i,c));
  assert(pitchGear(s,i,moved));
  assert(restoreWithReason(save(s)).state);
  // Whoever carries it may stop for a proper meal first.
  advanceUntil(s,()=>!s.unpack,{seconds:400,message:'the chairs reach their new place'});
  assert(!s.unpack&&pitched(s,item));
  assert.deepEqual(item.site,moved);
  assert.equal(s.terrainPads.length,before);
  const result=restoreWithReason(save(s));
  assert(result.state,result.reason);
}
console.log('PASS staged pitching, auto-layout, occupied tents, site recovery and reusing packed equipment');
{
 const s=prepareCamp(createWeekend(42,CAST));
 enableFastNavigation(s);
 assert(arrangeGear(s));
 advance(s,{seconds:130});
 s.time=405;
 for(const p of s.people){p.needs.hunger=50;p.lastMealAt=null;}
 let max=0,plates=0;
 for(let i=0;i<1100;i++){
  tick(s,.1);
  max=Math.max(max,s.people.filter(p=>p.needTask?.lunch&&p.needTask.elapsed>0).length);
  plates=Math.max(plates,s.people.filter(p=>p.needTask?.plated&&p.walk.length).length);
 }
 assert(max>=5&&plates>=1);
 assert(s.people.every(p=>p.lastMealAt>405));
 assert(restoreWithReason(save(s)).state);
}
console.log('PASS all twenty residents eat, carry plates and share lunch');
