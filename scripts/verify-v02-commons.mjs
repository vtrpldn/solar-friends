import assert from 'node:assert/strict';
import {village,advance} from './fixtures.mjs';
import {planField,resizeField,fieldPlacementError,restoreWithReason,save,PROJECTS} from '../web/v02/weekend/simulation.js';
import {defaults,found,gate,revise} from '../web/v02/weekend/commons.js';
// Everyone sits down and the village decides what is on its agenda.
const hear=(s,ids=s.people.map(r=>r.id))=>{s.commons.session={present:ids};advance(s,{seconds:1});};
const DECIDE=/^For the village to decide/;
import {trialSize} from '../web/v02/weekend/garden-estimate.js';
import {treatmentFactor,surveyReaches} from '../web/v02/weekend/river-reaches.js';
import {irrigationLimit} from '../web/v02/weekend/reserve.js';
import {lookAround} from '../web/v02/weekend/newcomer-visit.js';
function reload(s){
 const result=restoreWithReason(save(s));assert.ok(result.state,result.reason);return result.state;
}
function farm(){
 const {s}=village({story:true,seed:0,camp:'clearing'});
 for(let z=44;z<54;z++)for(let x=42;x<54;x++)if(!fieldPlacementError(s,x,z,[6,6]))return {s,x,z};
 throw Error('No room for fixture');
}
{
 let {s,x,z}=farm();found(s);
 const start=s.money,sites=s.projects.length;
 assert.match(planField(s,x,z,[6,6],0,{crops:['greens']}),DECIDE);
 assert.equal(s.money,start);assert.equal(s.projects.length,sites);
 s=reload(s);
 // A field the tanks cannot water waits for the meeting; nothing is authorized by hand.
 advance(s,{seconds:5,dt:1});
 assert.equal(s.projects.length,sites,'nothing is planted before the meeting');
 hear(s);
 let p=s.commons.queue[0];
 assert.match(p.status,/objects · Protect drinking water/);
 assert.equal(s.projects.length,sites);
 // The player asks again for a smaller plot and one harvest, as the card offers.
 const [fx,fz,size,rot,plan]=p.args;
 revise(s,p,[fx,fz,trialSize(size),rot,{...plan,rotation:'rest'}]);
 hear(s);
 assert.equal(s.projects.length,sites+1,JSON.stringify(s.commons.queue));
 const field=s.projects.at(-1);
 assert.equal(field.key,'field');
 s=reload(s);advance(s,{seconds:20});
 assert.equal(s.projects.length,sites+1);
 assert.equal(s.commons.trials.length,1);
 assert.doesNotMatch(resizeField(s,field.id,[6,6]),DECIDE,'resizing a field is an everyday change');
 const bad=JSON.parse(save(s));bad.commons.trials[0].spent=-1;
 assert.equal(restoreWithReason(JSON.stringify(bad)).state,null);
}
{
 const {s,x,z}=farm();
 assert.equal(planField(s,x,z,[6,6]),'');
 const p=s.projects.at(-1);
 for(const b of p.cultivation.beds){b.moisture=0;b.fertility=.2;}
 assert.equal(resizeField(s,p.id,[3,6]),'');
 assert.equal(resizeField(s,p.id,[6,6]),'');
 assert(p.cultivation.beds.every(b=>b.moisture===0&&b.fertility===.2));
}
{
 const {s}=village({story:true});
 found(s);
 gate(s,'rota',[[]],['water','spending'],'Rota');
 const p=s.commons.queue[0];
 hear(s,[s.people[0].id]);
 assert.match(p.status,/Too few came/);
 revise(s,p,[[]]);assert.deepEqual(p.replies,{});
 hear(s);
 assert.equal(s.commons.queue.length,0);
 s.community={arrivals:[{id:'joana'}]};
 assert.match(lookAround(s,'davi').checks[0].text,/for 8/,'five, Joana, and Davi with Clara');
 const source={enabled:true,kind:'camp',water:[16]},other={enabled:true,kind:'well',water:[2]};
 const water={commons:s.commons,infrastructure:{nodes:{1:source,2:other}}};
 assert.equal(irrigationLimit(water,source,{kind:'garden'}),3);
}
{
 const s={rain:true,nature:{clean:1,quality:1}};
 surveyReaches(s,Array(36).fill({z:15}),[{z:0,kg:250}]);
 assert(treatmentFactor(s,0)<treatmentFactor(s,15));
 assert.equal(s.nature.reaches[0].buffer,0);
}
console.log('PASS shared authority, garden, reserve, membership and river reaches');

// Absence, objections and asking again are covered by verify-v02-village-meetings.mjs.
{
 const {advanceWatch}=await import('../web/v02/weekend/advance-watch.js');
 const {s}=village({story:true});found(s);
 const watch=advanceWatch(s,{council:true},PROJECTS);
 // Advance days stops for a plan the village turned down, never for one that only waits.
 gate(s,'rota',[[s.people[1].id]],['work'],'Offer');
 assert.equal(watch.crossing().length,0);
 hear(s,[s.people[0].id]);
 assert.equal(watch.crossing().length,1);
 assert.equal(watch.crossing().length,0);
 revise(s,s.commons.queue[0],[[s.people[0].id]]);
 gate(s,'welcome',['joana',1],['membership'],'Welcome');
 assert.equal(watch.crossing().length,0);
 assert.equal(advanceWatch(s,{},PROJECTS).crossing().length,0);
 const broken=JSON.parse(save(s));broken.commons.queue[0].rules.period=5;
 assert.equal(restoreWithReason(JSON.stringify(broken)).state,null);
}
{
 const {configureCultivation}=await import('../web/v02/weekend/cultivation-overview.js');
 const {s,x,z}=farm();
 assert.equal(planField(s,x,z,[6,6],0,{crops:['greens'],irrigation:false}),'');
 const site=s.projects.at(-1);found(s);
 // Bed settings are everyday work and apply at once.
 configureCultivation(s,site,{irrigation:true});
 assert.equal(s.commons.queue.length,0);
 assert(site.cultivation.beds.every(b=>b.irrigation));
}
{
 const {tick}=await import('../web/v02/weekend/simulation.js');
 for(const mode of ['ordinary','paced','fast']){
  const {s}=village({story:true});found(s);
  const ids=[s.people[0].id];
  gate(s,'rota',[ids],['work'],'Rota');s.commons.session={present:s.people.map(r=>r.id)};
  for(let i=1;i<=(mode==='fast'?25:250);i++)tick(s,mode==='fast'?1:.1,mode==='paced'?(i%10?0:1):undefined);
  assert.deepEqual(s.commons.assigned,ids);
  assert.equal(reload(s).commons.history.length,2);
 }
}
console.log('PASS meetings, stops for refused plans, bulk changes and simulation speeds');
{
 const {quoteTrial,reservedCents,settleQuote,releaseQuote}=await import('../web/v02/weekend/trial-budget.js');
 const t={cap:15000,spent:12000};
 assert(!quoteTrial(t,'seed',4000));assert.equal(t.short,1000);
 assert(quoteTrial(t,'seed',2000));assert(quoteTrial(t,'seed',2000));
 assert(!quoteTrial(t,'pots',1500));assert.equal(t.short,500);
 assert.equal(reservedCents(t),2000);
 assert(settleQuote(t,'seed',1500));assert(!settleQuote(t,'seed',1500));
 assert(quoteTrial(t,'pots',1500));releaseQuote(t,'pots');
 assert.equal(reservedCents(t),0);assert.equal(t.spent,13500);
}
