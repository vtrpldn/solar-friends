import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {chooseNeed,advanceNeed} from '../web/v02/weekend/resident-needs.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {PROJECTS} from '../web/v02/weekend/simulation.js';

const spot={x:0,z:0};
const api={serviceSpot:()=>spot,route:()=>[spot],go:()=>true,groundSpot:()=>spot,camp:()=>spot,river:()=>spot};
function start(liters){
  const {s}=village();
  const camp=syncInfrastructure(s,PROJECTS).nodes[0];
  camp.water[0]=liters;
  const [r,friend]=s.people;
  return {s,camp,r,friend};
}
{
  const {s,r,camp}=start(0);
  r.needs.hydration=5;
  r.needs.fun=0;
  chooseNeed(s,r,0,api);
  assert.ok(!r.needTask,'do not start an activity that critical thirst will immediately cancel');
  assert.match(r.needBlocked,/clean water/);
  camp.water[0]=.5;
  s.time=r.needRetryAt;
  chooseNeed(s,r,0,api);
  assert.equal(r.needTask.kind,'hydration');
  advanceNeed(s,r,2,api);
  assert.equal(r.needs.hydration,25);
  assert.equal(camp.water[0],0);
}
{
  const {s,r,friend,camp}=start(1);
  r.needs.hygiene=5;
  friend.needs.hydration=20;
  chooseNeed(s,r,0,api);
  assert.ok(r.needTask.river,'wash at the river while the last litre is needed for drinking');
  advanceNeed(s,r,14,api);
  assert.equal(camp.water[0],1);
  assert.equal(r.needs.hygiene,78);
}
{
  const {s,r,friend,camp}=start(1.5);
  r.needs.hygiene=5;
  friend.needs.hydration=20;
  chooseNeed(s,r,0,api);
  assert.equal(r.needTask.site,camp.id);
  camp.water[0]=1;
  advanceNeed(s,r,14,api);
  assert.equal(camp.water[0],1,'check the reserve again at arrival');
  assert.equal(r.needs.hygiene,5);
}
for(const away of [false,true]){
  const {s,r,friend,camp}=start(away?1:1.5);
  r.needs.hygiene=5;
  friend.needs.hydration=20;
  if(away)friend.outsideWork={phase:'away'};
  chooseNeed(s,r,0,api);
  assert.equal(r.needTask.site,camp.id);
  advanceNeed(s,r,14,api);
  assert.equal(camp.water[0],away?0:.5,'only residents in the village need a local reserve');
  assert.equal(r.needs.hygiene,95);
}
console.log('PASS critical thirst, drinking reserve and interrupted washing');
