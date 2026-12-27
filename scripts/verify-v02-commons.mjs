import assert from 'node:assert/strict';
import {village,advance} from './fixtures.mjs';
import {planField,resizeField,fieldPlacementError,restoreWithReason,save,PROJECTS} from '../web/v02/weekend/simulation.js';
import {defaults,found,gate,evaluate,revise} from '../web/v02/weekend/commons.js';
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
 assert.match(planField(s,x,z,[6,6],0,{crops:['greens']}),/Roda/);
 assert.equal(s.money,start);assert.equal(s.projects.length,sites);
 s=reload(s);
 let p=s.commons.queue[0];
 p.allowTrial=p.delegate=true;p.cap=50000;
 advance(s,{seconds:24,dt:1});
 assert.equal(s.projects.length,sites+1,JSON.stringify(s.commons.queue));
 const field=s.projects.at(-1);
 assert.equal(field.key,'field');
 s=reload(s);advance(s,{seconds:20});
 assert.equal(s.projects.length,sites+1);
 assert.equal(s.commons.trials.length,1);
 assert.match(resizeField(s,field.id,[6,6]),/Roda|jobs/);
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
 found(s,{...defaults(),method:'majority',exceptions:{water:'consent'}});
 gate(s,'rota',[[]],['water','spending'],'Rota');
 const p=s.commons.queue[0];
 p.replies[s.people[0].id]='Protect the reserve';
 assert.equal(evaluate(s,p),false);
 revise(s,p,[[]]);assert.deepEqual(p.replies,{});
 assert.equal(evaluate(s,p),true);
 s.community={arrivals:[{id:'joana'}]};
 assert.match(lookAround(s,'davi').checks[0].text,/for 7/);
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
