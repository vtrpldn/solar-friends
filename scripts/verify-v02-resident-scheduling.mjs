// Scheduling regressions using the real priority ladder, routes and clock.
import assert from 'node:assert/strict';
import {village,addSite,advanceUntil} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {pierRow} from '../web/v02/weekend/marine.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {tick,PROJECTS,queueProduction} from '../web/v02/weekend/simulation.js';

function setup(options) {
  const f=village({seed:2,emergencyFood:false,...options});
  const {s}=f;
  delete s.opening;
  // Isolate the orders under test from unrelated wild resource gathering.
  s.naturalLandVersion=s.gatheringLandVersion=s.seedlingLandVersion=1;
  for(const r of s.people){
    for(const k in r.needs)r.needs[k]=96;
    r.energy=90;
  }
  return f;
}

{
  const {s}=setup({seed:17,camp:'shade'});
  applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
  const p=addSite(s,'fishing-pier',{x:30,z:pierRow(30,s.landSeed)});
  syncInfrastructure(s,PROJECTS);
  s.foodReserveDays=0;
  assert.equal(queueProduction(s,p.id,'line_fish'),'');
  advanceUntil(s,()=>s.people.some(r=>r.canoe?.stage==='board'),{seconds:300,message:'boarding the canoe'});
  const crew=s.people.find(r=>r.canoe), order=crew.operation;
  const friend=s.people.find(r=>r!==crew);
  for(const r of s.people)if(r!==crew && r!==friend)r.mind={memories:[],quietUntil:s.time+100};
  crew.needs.social=2;
  friend.needs.social=1;
  tick(s,.1);
  assert.equal(crew.operation,order,'an invitation cannot interrupt boarding');
  tick(s,.1);
  assert(crew.canoe && !crew.needTask);
}

{
  const {s}=setup();
  const [a,b]=s.people;
  Object.assign(a,{x:40,z:24});
  Object.assign(b,{x:41,z:24});
  a.needs.social=b.needs.social=1;
  tick(s,.1);
  assert.equal(a.needTask?.partner,b.id);
  for(const r of [a,b]){
    const target=r.needTask.target;
    assert(Math.hypot(r.x-target.x,r.z-target.z)<5,'nearby friends meet locally');
  }
  advanceUntil(s,()=>a.needHistory?.social===1,{seconds:35,message:'finish a short local chat'});
}
console.log('PASS nearby friends meet locally and a canoe trip stays assigned during invitations');
