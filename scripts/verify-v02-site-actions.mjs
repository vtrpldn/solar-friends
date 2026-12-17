import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {PROJECTS,PROCESSES,queueProduction,restore,save} from '../web/v02/weekend/simulation.js';
import {SITE_ACTIONS} from '../web/v02/weekend/site-actions.js';
import {residentAction} from '../web/v02/weekend/resident-motion.js';
import {requestService,upkeep} from '../web/v02/weekend/asset-upkeep.js';
import {createResident,animateResident,poseResident} from '../web/v02/residents/rig.js';
import {siteKits} from '../web/v02/residents/site-motion.js';
import {recipeBalance} from '../web/v02/weekend/production-accounting.js';

const {rig}=createResident('iara');
for(const motion of siteKits){
  const kit=()=>rig[motion];
  let previous,travel=0;
  for(let i=0;i<180;i++){
    poseResident(rig,motion,i/60);
    assert(kit().visible);
    const hand=rig.arms[1].elbow;
    const position=hand.localToWorld(hand.position.clone().set(0,-.25,0));
    const step=previous?position.distanceTo(previous):0;
    assert(step<.12,motion+' hand continuity');
    travel+=step;
    previous=position;
  }
  assert(travel>.2,motion+' uses both arms');
  animateResident(rig,motion,1,1);
  animateResident(rig,'walk',0,.04);
  assert(kit().visible);
  animateResident(rig,'walk',.5,.5);
  assert(!kit().visible);
}
for(const [id,recipe] of Object.entries(SITE_ACTIONS)){
  const key=Object.keys(PROJECTS).find(k=>PROJECTS[k].kind===recipe.kind && !['shelter','home-studio'].includes(k));
  const {s,sites:[p]}=village({sandbox:true,buildings:[{key,x:40,z:35,rotation:1}]});
  assert(recipeBalance(id,recipe).lossKg>=0);
  assert.equal(queueProduction(s,p.id,id),'');
  assert(queueProduction(s,p.id,id));
  const op=s.operations[0];
  advanceUntil(s,()=>op.work>0,{message:id+' starts'});
  const worker=s.people.find(r=>r.operation===op.id);
  assert.equal(residentAction(worker,null,op,PROCESSES[id]),recipe.motion);
  assert(restore(save(s)),id+' can reload mid-action');
  advanceUntil(s,()=>op.done,{message:id+' delivered',seconds:6400});
}
const {s,sites:[site]}=village({buildings:[{key:'house',x:40,z:35}],materials:{tools:4,hardware:4}});
const u=upkeep(s);
u.automatic=false;u.dailyBudget=500;
assert(requestService(s,site,PROJECTS));
site.condition=85;
assert.equal(requestService(s,site,PROJECTS),'');
assert(requestService(s,site,PROJECTS));
assert(restore(save(s)));
const job=u.jobs[0];
advanceUntil(s,()=>job.work>0,{message:'service begins'});
assert.equal(residentAction(s.people.find(r=>r.id===job.person),job),'tighten');
advanceUntil(s,()=>job.done,{message:'service completes'});
assert(site.condition>99);
console.log('PASS eight building actions, seven animated tool kits, deliveries, reloads and preventive maintenance');
