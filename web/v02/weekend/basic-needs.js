import {householdTank} from './reserve.js';
import {openLatrine,servicing} from './portable-camp.js';
import {amount, outOf} from './amounts.js';
import {hydrationDemand} from './hydration.js';
import {foodReserve} from './food-storage.js';
import {wasteWarnings} from './session-ui.js';
import {nodeIndex} from './wild-land.js';
import {toiletOpen} from './sanitation.js';

const liveNodes=s=>s.infrastructure?.nodes?nodeIndex(s.infrastructure).live:[];

// The drinking task needs at least half a litre at one enabled, non-animal tank.
// A usable reserve still needs an accessible route to the water.
export const drinkingTank = n => !['coop','goat_pasture','wetland'].includes(n.kind) && n.water?.[0] >= .5;
export function drinkingLitres(s,nodes=liveNodes(s)){
 return nodes.reduce((litres,n)=>litres+((s.commons?householdTank(s,n):n.enabled!==false && drinkingTank(n)) ? n.water[0] : 0),0);
}

// A resident's immediate need and the stock left in tanks can both be urgent.
// Keep them independent so the HUD and the water task list agree.
export function waterReserve(s, nodes = liveNodes(s)) {
  const here = (s.people || []).filter(r => r.outsideWork?.phase !== 'away');
  const litres = drinkingLitres(s, nodes);
  const daily = here.reduce((sum, r) => sum + hydrationDemand(s, r), 0);
  const hours = daily ? litres * 24 / daily : null;
  const active = s.mode !== 'sandbox' && here.length > 0;
  const thirsty = active ? here.filter(r => (r.needs?.hydration ?? 100) < 30) : [];
  const empty = active && litres < .5;
  return {litres, hours, empty, low: active && (empty || (hours !== null && hours < 6)), thirsty};
}

// A disconnected battery keeps its charge. Only enabled batteries participate
// in dispatch, and individual buildings still need a working connection.
export function batteryReserve(s, nodes = liveNodes(s)) {
  let available = 0, capacity = 0, disconnected = 0;
  for (const node of nodes) {
    if (node.enabled === false) disconnected += node.charge || 0;
    else {
      available += node.charge || 0;
      capacity += node.battery || 0;
    }
  }
  return {available, capacity, disconnected};
}

// Show small lighting loads in watts. Stored energy is measured separately in kWh.
export function formatPower(kW){
 if(Math.abs(kW)>=1)return `${Number(kW.toFixed(2))} kW`;
 if(kW>0&&kW<.001)return '<1 W';
 return `${Math.round(kW*1000)} W`;
}

// A blocked social break can remain on a resident while another meter drops.
// Match the task that failed, as reported by chooseNeed / the retry paths.
export function waitingForSanitation(r) {
 const why = r.needBlocked;
 if (!why) return false;
 if (/toilet|latrine/i.test(why)) return r.needs?.bladder < 30 || r.needs?.bowels < 30;
 return r.needs?.hygiene < 30 && (/wash/i.test(why) || why === 'Looking for somewhere to meet this need');
}

// Current service and reserve observations, not forecasts of future production.
export function powerShortages(s,nodes){
 const waiting=new Set((s.operations||[]).filter(o=>!o.done&&o.status==='Waiting for power').map(o=>o.site));
 return nodes.filter(n=>n.enabled!==false&&((n.demand>0&&!(n.power>=.99))||waiting.has(n.id)));
}
export function basicNeeds(s) {
 const nodes=liveNodes(s),enabled=nodes.filter(n=>n.enabled!==false);
 const count=s.people?.length||0,sys=s.infrastructure||{};
 const item=(id,label,status,summary,detail,panel)=>({id,label,status,summary,detail,panel});
 const loads=enabled.filter(n=>n.demand>0),short=powerShortages(s,enabled);
 const importing=sys.grid?.importing||0;
 const power=item('power','Power',short.length?'alert':importing>0?'watch':loads.length?'good':'neutral',short.length?'Shortage':importing>0?'Grid backup':loads.length?'Supplied':'No demand',short.length?`${short.length} building${short.length===1?'':'s'} undersupplied`:importing>0?`${formatPower(importing)} imported now`:`${formatPower(loads.reduce((n,a)=>n+a.demand,0))} requested`,'power');
 const residents=(s.people||[]).filter(r=>r.outsideWork?.phase!=='away');
 const battery=batteryReserve(s,nodes);
 if(battery.capacity||battery.disconnected)power.detail+=` · ${amount(battery.available)} kWh usable`+(battery.disconnected ? ` · ${amount(battery.disconnected)} kWh switched off` : '');
 const {litres,low,empty,thirsty,hours}=waterReserve(s,enabled);
 const status=empty||thirsty.length?'alert':low?'watch':residents.length?'good':'neutral';
 const supply=litres<.5?'No drinking water':low?'Low reserve':'In reserve';
 const summary=thirsty.length
   ? [empty?'Empty':low?'Low':'',`${thirsty.length} thirsty`].filter(Boolean).join(' · ')
   : residents.length?supply:count?'Away':'No residents';
 const detail=`${amount(litres)} L drinking water · ${supply}`+(thirsty.length?' · '+thirsty.map(r=>r.name).filter(Boolean).join(', '):'');
 const water=item('water','Water',status,summary,detail,'water');
 if(hours!==null&&!empty&&s.mode!=='sandbox'){
   const duration=hours>=24?'~'+Number((hours/24).toFixed(1))+' d left':hours<1?'<1 h left':'~'+Math.floor(hours)+' h left';
   water.estimate=(low||thirsty.length?summary+' · ':'')+duration;
   water.detail+=' · '+duration+' at current demand';
 }
 if(s.mode==='sandbox'){water.status='neutral';water.summary='Sandbox';water.detail='Resident hydration is maintained in sandbox';}
 const portions=foodReserve(s),days=count?portions/(count*3):0;
 const food=item('food','Food',!count?'neutral':!portions?'alert':days<1?'watch':'good',!count?'No residents':!portions?'No ready food':days<1?'Low reserve':'In reserve',`${portions} portions · ${amount(days)} days estimated`,'food');
 if(s.mode==='sandbox'){food.status='neutral';food.summary='Sandbox';food.detail='Unlimited food supplies';}
 const toilets=enabled.filter(n=>['home','eco_toilet'].includes(n.kind));
 const usable=toilets.filter(n=>toiletOpen(n));
 const warnings=nodes.flatMap(n=>wasteWarnings(n).map(text=>`${n.id===0?'Camp':`${n.kind.replaceAll('_',' ').replaceAll('-',' ')} #${n.id}`} · ${text}`));
 const washing=enabled.some(n=>['home','wash-station','eco_toilet','camp'].includes(n.kind)&&n.water[0]>=1&&n.capacity[2]-n.water[2]>=.8);
 const waiting=residents.filter(waitingForSanitation);
 const camp=sys.nodes?.[0];
 const stalls=s.gear?.filter((g,i)=>openLatrine(s,g)&&!servicing(s,i)).length??1;
 const included=s.gear?.filter(g=>g.id==='latrine'&&!g.packed&&!g.dismantle&&!openLatrine(s,g))||[];
 const placing=included.length&&!included.some(g=>g.site);
 const ready=camp?.enabled&&toiletOpen(camp)?stalls:0;
 // All camp stalls share one tank. A processor is not a toilet.
 const wasteTanks=camp?.enabled&&stalls?[camp,...toilets]:toilets;
 const wasteFree=wasteTanks.reduce((n,t)=>n+Math.max(0,t.capacity[3]-t.water[3]),0);
 const room=amount(wasteFree)+' L free';
 const missing=!usable.length&&!ready;
 const setup=missing&&included.length&&!stalls;
 const countLabel=(n,label)=>n+' '+label+(n===1?'':'s');
 const facilities=[usable.length&&countLabel(usable.length,'toilet'),ready&&countLabel(ready,'latrine')].filter(Boolean).join(' + ');
 const needsService=camp?.capacity[3]>0 && !toiletOpen(camp);
 const sanitaryStatus=waiting.length||missing&&!setup?'alert':setup?'neutral':!usable.length||warnings.length||!washing||needsService?'watch':'good';
 const sanitarySummary=waiting.length?'Residents waiting':setup?(placing?'Place latrine':'Setting up'):needsService&&stalls?'Service latrine':missing?'No toilet available':warnings.length?'Tanks filling':!usable.length?'Camp latrine':!washing?'No wash water':'Available';
 const details=[
  usable.length?`${usable.length} of ${toilets.length} toilet sites with space`:'',
  setup?(placing?'Place the included screened latrine from Camp gear':'Residents are setting up the included screened latrine'):
    ready?countLabel(ready,'screened latrine')+' with tank space':missing?'Check camp gear and toilet service':'',
  camp?.capacity[3]?`Temporary camp latrine · ${outOf(camp.water[3],camp.capacity[3],'L')} used`:'',
  needsService?'Service the waste tanks at camp':'',
  wasteTanks.length?room+' in toilet tanks':'',
  washing?'Washing stocked':'No stocked washing facility',
  waiting.length?`${waiting.length} waiting for care`:'',
  ...warnings,
 ];
 const sanitation=item('sanitation','Sanitation',sanitaryStatus,sanitarySummary,details.filter(Boolean).join(' · '),'water');
 sanitation.headline=setup?'Included':usable.length&&ready?countLabel(usable.length+ready,'site'):facilities||'0 sites';
 sanitation.facilities=facilities||sanitation.headline;
 if(usable.length&&ready&&!waiting.length&&!needsService&&!warnings.length&&washing)sanitation.summary=usable.length+' built + '+ready+' camp';
 if(washing&&!missing&&!waiting.length&&!needsService&&!warnings.length)
   sanitation.reading=sanitation.summary+' · '+room;
 if(!washing&&sanitarySummary!=='No wash water'&&!setup)sanitation.reading=sanitation.summary+' · Check washing';
 if(portions&&count&&s.mode!=='sandbox'){
  food.estimate=days<1?`~${Math.max(1,Math.round(days*24))} h left`:`~${Number(days.toFixed(1))} d left`;
 }
 return [power,water,food,sanitation];
}

const explanations={
 food:'Estimated at three portions per resident per day, before spoilage. Includes local deliveries. Excludes uncooked crops and incoming orders.',
 water:'Low reserve means under six hours at current activity and temperature. Only enabled, non-animal tanks with at least 0.5 L count. Residents still need a path to the water.',
 sanitation:'Toilets need half a litre of space. Tanks at 90% or more need attention. Access and occupancy may limit service.',
 power:'Current requested loads. Future work and nighttime lighting may need more power.',
};
export function renderBasicNeeds(root,s,statuses=basicNeeds(s)) {
 const marks={good:'✓',watch:'!',alert:'!',neutral:'·'};
 const tank=document.getElementById('tank-attention');
 const buttons={sanitation:tank};
 for(const button of root.querySelectorAll('[data-panel]'))buttons[button.dataset.panel]=button;
 tank.disabled=buttons.water.disabled;
 for(const row of statuses){
  const b=buttons[row.id];
  b.dataset.need=row.id;
  b.dataset.status=row.status;
  if(row.headline)b.querySelector('b').textContent=row.headline;
  const status=b.querySelector('.resource-trend');
  status.textContent=`${marks[row.status]} ${row.reading||row.estimate||row.summary}`;
  status.classList.add('need-status');
  const destination=row.panel==='water'?'water and sanitation':row.panel;
  const action=b.disabled?'Choose a campsite to manage supplies.':`Open ${destination} management.`;
  const detail=`${row.label}: ${row.summary}. ${row.detail}.`;
  b.setAttribute('aria-label',`${detail} ${action}`);
  b.title=`${detail} ${explanations[row.id]} ${action}`;
 }
}
