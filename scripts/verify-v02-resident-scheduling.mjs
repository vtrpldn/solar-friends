// Scheduling regressions using the real priority ladder, routes and clock.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {pierRow} from '../web/v02/weekend/marine.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {tick,PROJECTS,queueProduction,requiredLoads,prioritize} from '../web/v02/weekend/simulation.js';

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

function sendAwayFromStock(s){
  for(const [i,r] of s.people.entries()){
    r.x=s.stock.x-3-i;
    r.z=s.stock.z+3;
  }
}

{
  const {s,sites:[shop,house]}=setup({buildings:['workshop',{key:'house',built:false}]});
  shop.condition=69;
  sendAwayFromStock(s);
  tick(s,.1);
  const job=s.upkeep.jobs.find(j=>j.target===shop.id);
  const runner=s.people.find(r=>r.id===job.person);
  assert.equal(runner?.action,'collect');
  assert.equal(s.people.filter(r=>r.action==='collect' && !r.job && !r.stockRun && !r.operation).length,1,'one pickup per repair');
  assert(s.people.some(r=>r.job===house.id),'other workers can build');
  const tools=s.materials.tools;
  runner.needs.hunger=4;
  tick(s,.1);
  assert.equal(runner.action,'eat');
  advanceUntil(s,()=>job.partsPaid,{seconds:30,message:'another resident takes over the parts run'});
  assert.notEqual(job.person,runner.id);
  assert.equal(s.materials.tools,tools-1);
}

for(const priority of [false,true]){
  const {s,sites:[far,near]}=setup({buildings:[
    {key:'shed',x:47,z:4,built:false},{key:'shed',x:36,z:-8,built:false}
  ]});
  sendAwayFromStock(s);
  far.delivered=requiredLoads(far)-1;
  near.delivered=requiredLoads(near);
  if(priority)prioritize(s,far.id);
  tick(s,.1);
  assert.equal(s.people[0].job,priority?far.id:near.id,'priority wins, otherwise prefer the closer equal job');
  assert.equal(s.people.filter(r=>r.job===far.id).length,1,'one runner for the final load');
  advanceUntil(s,()=>s.people.some(r=>r.cargo && r.job===far.id),{seconds:20,message:'pick up last load'});
  advance(s,{seconds:2});
  assert.equal(s.people.filter(r=>r.job===far.id).length,1,'incoming materials are already spoken for');
  advanceUntil(s,()=>far.work>0,{seconds:120,message:'assemble after the last delivery'});
}
console.log('PASS one runner per pickup, handoff during a meal, local construction and explicit priorities');
