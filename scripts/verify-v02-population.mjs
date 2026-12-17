import assert from 'node:assert/strict';
import {CAST,FOUNDERS,validRoster} from '../web/v02/residents/roster.js';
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
import {village,advance,DAY} from './fixtures.mjs';
import {welcomeHomes,welcomeResident,applicants,assignHome} from '../web/v02/weekend/simulation.js';
{
  const {s,sites:[home]}=village({buildings:['home-shared']});
  assert.deepEqual(applicants(s),['joana','davi','marina']);
  assert(welcomeResident(s,'mateus',home.id));
  assert(welcomeResident(s,'joana',-1));
  assert.equal(welcomeResident(s,'joana',home.id),'');
  assert.deepEqual(applicants(s),['davi','marina']);
  assert(welcomeResident(s,'joana',home.id));
  const guest=s.people.at(-1);
  assert.equal(guest.welcome.guide,'iara');
  advance(s,{seconds:10});
  const loaded=restoreWithReason(save(s));
  assert(loaded.state,loaded.reason);
  advance(loaded.state,{seconds:45});
  assert(!loaded.state.people.at(-1).welcome);
  assert.equal(loaded.state.people.at(-1).friendships.iara,37);
  s.time=DAY*7;
  assert.deepEqual(applicants(s),['teresa','miguel','camila']);
}
{
  const {s,sites:[home]}=village({buildings:['home-studio']});
  s.mode='sandbox';
  assert.equal(applicants(s).length,15);
  s.infrastructure.nodes[home.id].enabled=false;
  assert(welcomeResident(s,'beatriz',home.id));
  s.infrastructure.nodes[home.id].enabled=true;
  assert.equal(welcomeResident(s,'beatriz',home.id),'');
  for(const r of s.people.slice(0,5))assignHome(s,r.id,home.id);
  assert.equal(welcomeHomes(s,'joana').length,0);
  assert(welcomeResident(s,'joana',home.id));
}
console.log('PASS weekly letters, bed capacity, Sandbox invitations and familiar guide after save and reload');
