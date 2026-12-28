// Controlled paired experiments. Each branch starts from the identical serialized village.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {village,HOUR} from './fixtures.mjs';
import {restoreWithReason,save,fieldPlacementError,planField,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {setShift} from '../web/v02/weekend/shift-roster.js';
import {weatherAt} from '../web/v02/weekend/weather.js';
import {skipDays} from '../web/v02/weekend/time-skip.js';
import {defaults,found,authorize} from '../web/v02/weekend/commons.js';
import {householdWater} from '../web/v02/weekend/reserve.js';
const dir='artifacts/ecovila';
await mkdir(dir,{recursive:true});
function load(data){
 const {state,reason}=restoreWithReason(data);
 assert.ok(state,reason);enableFastNavigation(state);return state;
}
function shifts(s,n){
 for(const r of s.people)if(['nina','bento'].includes(r.id))setShift(s,r,n);
}
for(const seed of process.argv[2]?[Number(process.argv[2])]:[42,12]){
 const base=seed===42?load(await (await import('node:fs/promises')).readFile(dir+'/coast-42-start.json','utf8')):village({story:true,seed,camp:'clearing'}).s;
 ensureNaturalLand(base,PROJECTS);
 shifts(base,8);
 let coords=seed===42?[39,-13]:null;
 for(let z=34;!coords&&z<=60;z++)for(let x=30;x<=65;x++)if(!fieldPlacementError(base,x,z,[6,6])){coords=[x,z];break;}
 assert.ok(coords);
 const initial=save(base);
 await writeFile(dir+'/matched-'+seed+'.json',initial);
 for(const policy of ['trial','majority']){
  let s=load(initial);
  found(s,{...defaults(),reserve:60,method:policy==='majority'?'majority':'consent',target:policy==='majority'?'Village crops eaten':'Drinking reserve'});
  assert.match(planField(s,...coords,[6,6],0,{crops:['radish','greens'],rotation:'alternate'}),/Roda/);
  const p=s.commons.queue[0];
  p.cap=50000;
  assert.equal(authorize(s,p,true),'');
  const series=[];
  for(let day=1;day<=Number(process.argv[3]||273);day++){
   if(day===190||day===211)shifts(s,day===190?0:8);
   const rain=Array.from({length:24},(_,i)=>weatherAt(s,s.time+i*HOUR).rainMmPerHour).reduce((a,b)=>a+b,0);
   await skipDays(s,1,{fast:true,yieldControl:()=>{}});
   if(day===1||day%7===0)s=load(save(s));
   if(day%28===0)console.log(seed,policy,day,s.money);
   const fields=s.projects.filter(p=>p.key==='field');
   series.push({day,rain,cash:s.money,water:householdWater(s),residents:s.people.length,field:fields.map(p=>p.fieldSize),
    soil:fields.map(p=>p.cultivation.beds[0].moisture),river:s.nature?.clean,record:s.fieldNotes.days.at(-1),
    shifts:s.people.filter(r=>r.outsideJobEnabled).map(r=>r.id),decisions:s.commons.history.slice(0,2),pending:s.commons.queue.map(p=>p.status)});
  }
  await writeFile(dir+'/paired-'+seed+'-'+policy+'-final.json',save(s));
  await writeFile(dir+'/paired-'+seed+'-'+policy+'.json',JSON.stringify({series,reviews:s.commons.reviews,trials:s.commons.trials}));
  console.log(seed,policy,series.at(-1).field,s.commons.reviews.length);
 }
}
