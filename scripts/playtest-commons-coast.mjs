// The original coastal camp, with a common save taken before founding.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {save,restoreWithReason,createWeekend,prepareCamp,beginArrival,skipArrival,arrangeGear,
 enableFastNavigation,PROJECTS,plan,planField,tick} from '../web/v02/weekend/simulation.js';
import {DEFAULT_SETTINGS,registerWorld,applySettings} from '../web/v02/weekend/world-settings.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {setShift} from '../web/v02/weekend/shift-roster.js';
import {defaults,found,authorize} from '../web/v02/weekend/commons.js';
import {householdWater} from '../web/v02/weekend/reserve.js';
import {DAY} from '../web/v02/weekend/weather.js';
const dir='artifacts/ecovila';
await mkdir(dir,{recursive:true});
function load(data){
 const {state,reason}=restoreWithReason(data);assert.ok(state,reason);
 enableFastNavigation(state);return state;
}
const settings={...DEFAULT_SETTINGS,coast:'ocean'};
registerWorld(42,settings);
const camp=load(save(beginArrival(applySettings(prepareCamp(createWeekend(42)),settings))));
ensureNaturalLand(camp,PROJECTS);skipArrival(camp);assert(arrangeGear(camp));
for(const r of camp.people)if(['nina','bento'].includes(r.id))setShift(camp,r,8);
for(const [key,x,z] of [['gathering',36,-14],['table-canopy',36,-17],['tarp-stores',33,-11],['camp-kitchen',37,-10],['rain-barrel',31,-8]])assert.equal(plan(camp,key,x,z),'');
const original=save(camp);
await writeFile(dir+'/coast-42-start.json',original);
for(const policy of ['trial','full','defer']){
 let s=load(original);
 found(s,{...defaults(),reserve:15});
 assert.match(planField(s,39,-13,[6,6],0,{crops:['radish','greens'],rotation:'alternate'}),/Roda/);
 const request=s.commons.queue[0];
 request.cap=15000;
 if(policy!=='defer')assert.equal(authorize(s,request,policy==='trial'),'');
 s=load(save(s));
 const snapshots={},days=[];
 for(let i=1;i<=65*DAY;i++){
  tick(s,1);
  const trial=s.commons.trials[0];
  if(trial)assert(trial.spent<=trial.cap);
  const checkpoint=trial?.spent&&!snapshots.paid?'paid':!snapshots.haul&&s.operations?.some(o=>!o.done&&o.water?.amount>0&&o.phase!=='pickup')?'haul':null;
  if(checkpoint){
   snapshots[checkpoint]=i;const data=save(s);
   await writeFile(dir+'/coast-'+policy+'-'+checkpoint+'.json',data);
   s=load(data);
  }
  if(i%DAY===0)days.push({day:i/DAY,cash:s.money,water:householdWater(s),record:s.fieldNotes.days.at(-1),spent:trial?.spent});
 }
 await writeFile(dir+'/coast-'+policy+'-final.json',save(s));
 const {queue,history,reviews,trials}=load(save(s)).commons;
 assert(trials.length<=1);
 const fields=s.projects.filter(p=>p.key==='field').map(p=>p.fieldSize);
 await writeFile(dir+'/coast-'+policy+'.json',JSON.stringify({queue,history,reviews,trials,fields,snapshots,days}));
 console.log(policy,fields,snapshots,trials);
}
