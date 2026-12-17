// node scripts/measure-ecovillage.mjs ipe 100 > ipe.csv
// One process per village. Keep running through shortages, without intervening.
import {writeFileSync} from 'node:fs';
import {observeResidents} from './resident-metrics.mjs';
import {DAY,advance} from './fixtures.mjs';
import {ECOVILLAGES,createEcovillage} from '../web/v02/weekend/ecovillages.js';
import {save,restoreWithReason,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {foodPortions} from '../web/v02/weekend/food-storage.js';

const village=ECOVILLAGES.find(v=>v.id===process.argv[2]);
const days=Number(process.argv[3]??100);
if(!village||!Number.isSafeInteger(days)||days<1)throw Error('Expected a village ID and a positive whole number of days');
const {state:s,reason}=restoreWithReason(save(createEcovillage(village,'story')));
if(!s)throw Error(reason);
enableFastNavigation(s);
const observer=process.env.RESIDENT_REPORT?observeResidents(s):null;
const initial=s.money,start=s.time;
const round=n=>Math.round(n*100)/100;
console.log('village,day,cash_brl,net_brl,harvest_kg,portions,min_portions,empty_ticks,hungry_ticks,thirsty_ticks,power_samples,sanitation_samples,save_ok');
for(let day=1;day<=days;day++){
  let min=Infinity,empty=0,hungry=0,thirsty=0,power=0,sanitation=0;
  for(let i=1;i<=DAY;i++){
    advance(s,{seconds:1,dt:1});
    observer?.sample();
    const food=foodPortions(s);
    min=Math.min(min,food);
    if(!food)empty++;
    if(s.people.some(r=>r.needs.hunger<5))hungry++;
    if(s.people.some(r=>r.needs.hydration<10))thirsty++;
    if(i%20===0){
      if(Object.values(s.infrastructure.nodes).some(n=>n.demand&&n.power<=.99))power++;
      if(s.infrastructure.sanitationBlocked)sanitation++;
    }
  }
  if(s.time!==start+day*DAY)throw Error('Unexpected simulation time on day '+day);
  const kg=s.projects.flatMap(p=>p.cultivation?.beds||[]).reduce((sum,b)=>sum+b.exportedKg,0);
  const snapshot=save(s),check=restoreWithReason(snapshot);
  if(!check.state)console.error(day,check.reason);
  if(process.env.SAVE_DIR&&(day%10===0||day===days||!check.state))
    writeFileSync(process.env.SAVE_DIR+'/'+village.id+'-'+day+'.json',snapshot);
  console.log([village.id,day,round(s.money),round(s.money-initial),round(kg),foodPortions(s),min,empty,hungry,thirsty,power,sanitation,Number(!!check.state)].join(','));
}
if(observer)writeFileSync(process.env.RESIDENT_REPORT,JSON.stringify(observer.report(days*DAY),null,2)+"\n");
