import {calendar} from './weather.js';
import {brl} from './money.js';

const day=t=>calendar(t).absoluteDay+1;
const decimal=n=>Number(n.toFixed(2));
// What the village has recorded: `figures` sum up complete days, `events` are dated, newest first.
export function records(s,filter=''){
  const j=s.fieldNotes, events=[];
  if(!j)return {figures:['Observations will begin when time moves.'],events};
  const rows=['Observations since Day '+day(j.since)+'. Only complete recorded days are compared.'];
  if(!filter||filter==='habitat'){
    const a=s.infrastructure?.account;
    if(a?.treatedRiver||a?.handTreated)rows.push('River treatment since records began · '+decimal(a.treatedRiver||0)+' L pumped · '+decimal(a.treatmentKWh||0)+' kWh of pump energy used for treatment · '+decimal(a.handTreated||0)+' L treated by hand over '+(a.treatmentTrips||0)+' trips.');
    for(const [k,r] of Object.entries(s.nature?.reaches||{})){
      if(r.load||r.clean<.99)rows.push('River rows '+(k*8)+'–'+(k*8+7)+' · bank cover '+Math.round(100*r.buffer)+'% · upstream runoff '+decimal(r.incoming||0)+' kg equivalent · cleanliness '+Math.round(100*r.clean)+'% · aquatic health '+Math.round(100*r.quality)+'%. Restore banks near manure runoff. Dirty intakes need extra pump power or more trips.');
    }
    for(const pit of Object.values(s.disposal||{}))rows.push('Covered pit at '+pit.x+', '+pit.z+' · '+decimal(pit.litres)+' / '+pit.capacity+' L · '+decimal(pit.settled||0)+' L settled'+(pit.litres?' · first load settles from Day '+(day(pit.since)+90):''));
  }
  for(const key of Object.keys(s.goals?.archived||{}))rows.push('Historical award · '+key+' · previous evidence unverified.');
  if(j.camp!==undefined&&!j.entries.some(e=>e.kind==='arrival'&&!e.people.length))rows.push('Day '+day(j.camp)+' · Camp established.');
  if(j.orchard!==undefined&&!j.entries.some(e=>e.kind==='orchard'))rows.push('Day '+day(j.orchard)+' · First recorded orchard delivery.');
  if(s.mode==='sandbox')rows.push('Sandbox has unlimited supplies. Meal coverage, imports and household costs cannot measure self-sufficiency here.');
  const days=j.days.filter(d=>d.day>=day(j.since));
  if(days.length){
    const food=days.slice(-30), end=days.at(-1), first=days.at(-90)??days[0];
    const sum=(items,key)=>decimal(items.reduce((a,d)=>a+d[key],0));
    if(s.mode!=='sandbox'&&(!filter||filter==='food'))rows.push(food.length+' days · '+sum(food,'meals')+' individual pantry meals, excluding group meals · '+sum(food,'imports')+' food units received from town across ingredients and prepared foods. '+food.filter(d=>d.hungry).length+' days with acute hunger at home. '+food.filter(d=>d.food>=3*d.people).length+' nights with a day’s portions in store.');
    if(!filter||filter==='food'){
      for(const n of [7,28]){
        const observed=days.slice(-n),diet={};
        for(const d of observed)for(const [key,value] of Object.entries(d.diet||{}))diet[key]=(diet[key]||0)+value;
        rows.push(observed.length+' of '+n+' days · resident servings including shared meals · '+(Object.entries(diet).map(([k,v])=>decimal(v)+' '+k).join(', ')||'no origins recorded')+' · '+decimal(sum(observed.map(d=>({v:d.hungryTime||0})),'v')*24/3200)+' h with someone acutely hungry.');
      }
    }
    if(end.day>first.day){
      if(!filter||filter==='power')for(const count of [7,28]){
        const readings=days.slice(-count-1),base=readings[0];
        if(readings.length!==count+1||end.day-base.day!==count||readings.slice(1).some(r=>!r.complete))continue;
        const used=end.used-base.used,local=Math.max(0,used-(end.grid-base.grid));
        rows.push(count+' days · '+(used>0?decimal(local)+' of '+decimal(used)+' kWh supplied locally ('+decimal(100*local/used)+'%)':'No local load recorded')+' · '+decimal(end.generated-base.generated)+' kWh generated · '+(base.curtailed==null?'Curtailment unavailable':decimal(end.curtailed-base.curtailed)+' kWh curtailed')+' · '+readings.slice(1).filter(r=>r.unmet).length+' days with unmet demand.');
      }
      if(!filter||filter==='power')rows.push('Over '+(end.day-first.day)+' days · '+decimal(end.grid-first.grid)+' kWh imported, '+decimal(end.generated-first.generated)+' kWh generated locally, '+decimal(end.used-first.used)+' kWh consumed. Storage and losses affect totals. '+days.slice(-90).slice(1).filter(d=>d.unmet).length+' days with power shortages.');
      if(!filter||filter==='habitat')rows.push('Largest connected patch · '+first.cover+' → '+end.cover+' trees. Field and orchard deliveries · '+sum(days.slice(-90).slice(1),'harvest')+' kg.');
    }
    const ledger=s.finances;
    if(ledger?.daily&&(!filter||filter==='income')){
      const start=Math.max(day(ledger.dailySince??ledger.since),j.day-28);
      const sums={};
      for(const d of ledger.daily)if(d.day>=start&&d.day<j.day)
        for(const [k,v] of Object.entries(d.categories))sums[k]=(sums[k]||0)+v;
      const cost=Object.entries(sums).reduce((n,[k,v])=>['construction','freight'].includes(k)?n:n+Math.max(0,-v),0);
      if(start<j.day)rows.push((j.day-start)+' days · wages '+brl((sums.outsideWork||0)/100)+' · sales '+brl((sums.sales||0)/100)+' · net operating costs '+brl(cost/100)+' excluding construction.');
    }
  }
  for(const y of [...j.years].reverse())rows.push('Year '+y.day/365+' · '+y.people+' residents · '+y.food+' portions · '+brl(y.money));
  for(const e of j.entries)if(!filter||(filter==='orders'&&e.kind==='order')||(filter==='community'&&e.kind!=='order')||(filter==='food'&&['meeting','orchard'].includes(e.kind)))
    events.push({day:'Day '+day(e.time),text:e.text+(e.kind==='gathering'&&e.people.length?' · '+e.people.map(id=>s.people.find(r=>r.id===id)?.name).join(', '):'')});
  if(rows.length===1&&!events.length)rows.push('No further observations for this period yet.');
  return {figures:rows,events};
}
export function register(s,filter=''){
  const {figures,events}=records(s,filter);
  return [...figures,...events.map(e=>e.day+' · '+e.text)];
}
