import assert from 'node:assert/strict';
import {village,DAY,HOUR,addSite} from './fixtures.mjs';
import {PROJECTS,footprint,save,restore,queueProduction,tick,campLocation,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {survey} from '../web/v02/weekend/ecology.js';
import {upcomingMilestones} from '../web/v02/weekend/time-skip-milestones.js';
import {biologicalStep,beginBiology} from '../web/v02/weekend/biological-production.js';
import {ensureCultivation,cultivationStep} from '../web/v02/weekend/cultivation.js';
import {skipDays} from '../web/v02/weekend/time-skip.js';

const fixture=()=>village({seed:7,buildings:[{key:'apiary',x:40,z:40}]});
const sample=s=>survey(s,PROJECTS,footprint,campLocation(s));
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
for(const dx of [-11,11]){
 const {s,sites:[h]}=fixture();
 const orchard=addSite(s,'orchard',{x:40+dx-2,z:38});
 sample(s);
 assert.equal(h.forage,.25);
 assert.equal(orchard.hiveSupport,.25);
}
{
 const {s,sites:[h]}=fixture();
 const p=addSite(s,'field',{x:43,z:40});p.fieldSize=[24,3];
 const beds=ensureCultivation(s,p).beds,near=beds[0],far=beds.at(-1);
 Object.assign(far,{crop:'pumpkin',stage:'growing',growth:.55});
 sample(s);
 assert.equal(h.forage,0,'distant bloom is outside flight range');
 const records=structuredClone(s.nature.records);
 Object.assign(near,{crop:'pumpkin',stage:'growing',growth:.55});
 sample(s);
 assert.equal(h.forage,0,'forage waits for the hourly survey');
 assert.deepEqual(s.nature.records,records);
 s.time=HOUR;sample(s);
 assert.equal(h.forage,.25);
 assert.equal(near.hiveSupport,.25);
 assert(!far.hiveSupport);
 cultivationStep(s,1,()=>true,PROJECTS);
 assert(near.pollination>far.pollination);
 const loaded=restore(save(s));
 assert.deepEqual(loaded?.nature,s.nature);
 const field=loaded.projects.find(t=>t.id===p.id);
 assert.equal(field.cultivation.beds[0].hiveSupport,.25);
 field.cultivation.beds[0].growth=.92;
 loaded.time=2*HOUR;sample(loaded);
 assert.equal(loaded.projects.find(t=>t.id===h.id).forage,0);
 assert(!field.cultivation.beds[0].hiveSupport);
}
for(const [day,season] of [[0,1],[140,.9]]){
 const {s,sites:[h]}=fixture();
 s.time=day*DAY;sample(s);
 assert.equal(queueProduction(s,h.id,'honey'),'');
 const op=s.operations.at(-1);
 beginBiology(s,op,{});
 assert(op.status.includes((660/season).toFixed(1)));
 op.growthRemaining=DAY;
 const event=upcomingMilestones(s,1,{projects:PROJECTS}).find(e=>e.title.startsWith('honey'));
 assert(!event.withinSkip);
 close(event.remaining,2*DAY/season);
 biologicalStep(s,1);
 close(DAY-op.growthRemaining,DAY/event.remaining);
 assert(op.status.includes((2/season).toFixed(1)));
}
{
 const {s,sites:[h]}=fixture();
 addSite(s,'orchard',{x:47,z:38});
 sample(s);
 assert.equal(queueProduction(s,h.id,'honey'),'');
 const op=s.operations.at(-1);
 beginBiology(s,op,{});
 for(const mode of ['play','paced','fast']){
  const v=restore(save(s));enableFastNavigation(v);
  if(mode==='play')for(let i=0;i<10;i++)tick(v,.1);
  else{
   let stop=false,now=0;
   await skipDays(v,1,{fast:mode==='fast',now:()=>now+=13,yieldControl:async()=>{},progress:f=>stop=f>=1/DAY,cancelled:()=>stop});
  }
  const loaded=restore(save(v));
  assert.deepEqual(loaded?.nature,s.nature);
  close(op.growthRemaining-loaded.operations.find(o=>o.id===op.id).growthRemaining,.625);
 }
}
console.log('PASS apiary range, flowering beds, honey timing, seasonal forecasts and reload');
