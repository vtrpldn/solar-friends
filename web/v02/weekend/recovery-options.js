// A quote, never a reservation. Use the same split, fare and cents as automatic shopping.
import {platesADay} from './family.js';
import {counted} from './amounts.js';
import {foodOrderQuote,usefulFoodOrder,groceryBlocker,PROJECTS,PROCESSES,MATERIALS} from './simulation.js';
import {foodPortions,foodReserve,countPortions} from './food-storage.js';
import {inboundFood,pantryForecast} from './food-planning.js';
import {purchaseQuantity} from './trip-state.js';
import {brl} from './money.js';
import {plannedFood,weekAhead} from './money-ahead.js';
import {upcomingMilestones,milestoneTime} from './time-skip-milestones.js';
import {names} from '../residents/roster.js';

export function provisions(s){
  const incoming=inboundFood(s);
  // Forecasting can initialize missing lots on older villages.
  const copy={...s,materials:{...s.materials},foodStorage:structuredClone(s.foodStorage)};
  const planned=plannedFood(copy,PROJECTS,PROCESSES);
  const plan=pantryForecast(copy,s.foodReserveDays,planned);
  const ready=foodPortions(s),moving=foodReserve(s)-ready;
  const stock=counted(ready,'portion')+' in stores · '+moving+' more moving between stores · '+counted(incoming.length,'incoming food order')+'. '+
    counted(s.people.length,'person usually needs','people usually need')+' '+platesADay(s)+' portions a day.';
  const q=foodOrderQuote(s,incoming,plan.served);
  const lines=[stock];
  const returning={};
  for(const op of s.operations||[])if(!op.done&&op.phase==='return')
    for(const [id,lots] of Object.entries(op.foodOutput||{}))
      returning[id]=(returning[id]||0)+lots.reduce((total,l)=>total+l.n,0);
  const portions=countPortions(returning);
  if(portions)lines.push(counted(portions,'portion')+' coming from local production. Wait for delivery before counting them as ready.');
  if(ready&&s.people.some(r=>r.needs?.hunger<25))lines.push('Check access to the stores before ordering more.');
  const cooking=planned.find(t=>t.planned)?.foodLots.reduce((n,l)=>n+l.n,0);
  if(cooking)lines.push('Residents can cook '+cooking+' more portions from crops in stores and ripe beds. Groceries wait for those.');
  if(!plan.target)lines.push('No food reserve target. Set a horizon in Food if you want automatic coverage.');
  if(plan.shortfall){
    lines.push(plan.served+' of '+plan.target+' planned portions usable before expiry, including expected deliveries.');
    lines.push((q.split?'Split sack':'Full sack')+' · '+q.quantity+' portions for '+brl(q.cost/100)+' including '+brl(q.fare)+' transport. Available '+brl(q.cash/100)+' · daily allowance left '+brl(Math.max(0,q.remaining)/100)+'.');
    if(q.cash<q.cost)lines.push('Short '+brl((q.cost-q.cash)/100)+' after protected freight. Check paid work or local ingredients.');
    if(q.remaining<q.cost)lines.push('Review the daily purchase limit in Food. Raising it adds no money.');
    if(s.emergencyFood===false)lines.push('Automatic food buying is off.');
    if(!usefulFoodOrder(copy,planned,plan.served,plan.shortfall,q.quantity))
      lines.push('Automatic buying waits until enough of a fresh order can be used before expiry.');
    const reason=groceryBlocker(s,q.pack);
    if(reason)lines.push(reason);
    if(s.nextFoodTrip>s.time)lines.push('Waiting for the next automatic shopping check.');
    if(incoming.length)lines.push('Check existing deliveries before ordering again.');
    lines.push(s.deliveryOnly?'Delivery needs space in stores.':'A new pickup needs room in stores, a working car and a clear route. A hungry driver can collect groceries if free, with energy above 35 and bladder, bowels and hygiene above 10.');
  }
  return {lines,plan,q,ready};
}

// The coming week in a few lines: how money and food end up, and what arrives when.
export function weekSummary(s){
  const coming=[], add=(when,title,detail)=>coming.push({when,title,detail});
  let money=null,food=null;
  if(s.mode!=='sandbox'){
    const week=weekAhead(s,PROJECTS,PROCESSES,MATERIALS);
    const flows=[[week.wages,'wages'],[week.dues,'contributions'],[week.sales,'sales'],[-week.groceries,'groceries'],[-week.power,'grid power'],[-week.supplies,'feed, seeds and repairs'],[-week.owed,'loans and shares paid back']]
      .filter(([n])=>n).map(([n,what])=>(n<0?'−':'+')+brl(Math.abs(n))+' '+what);
    money={low:week.after<0||!!week.runsOut,
      value:week.after<0?brl(-week.after)+' short':'About '+brl(week.after)+' left',
      detail:(week.runsOut?'Money runs out in about '+counted(week.runsOut,'day')+'. ':'')+
        (flows.length?flows.join(' · ')+'. ':'')+(week.workers?'':'Nobody has town work ahead. ')+'New building is not counted.'};
    // Forecasting may create missing food lots, so it works on a copy.
    const copy={...s,materials:{...s.materials},foodStorage:structuredClone(s.foodStorage)};
    const supply=pantryForecast(copy,7,plannedFood(copy,PROJECTS,PROCESSES));
    const rest=supply.shortfall>0;
    food={low:rest&&s.emergencyFood===false,
      value:supply.served+' of '+supply.target+' portions covered',
      detail:'By stores, orders and crops waiting to be cooked. '+
        (rest&&week.harvest?'Ripening crops should add '+week.harvest+'. ':'')+
        (!rest?'':s.emergencyFood===false?'Automatic food buying is off.':'Groceries cover the rest.')};
  }
  for(const trip of [s.trip,s.secondTrip,s.delivery]){
    if(!trip||trip.saleOnly)continue;
    if(!trip.project&&!trip.shipments&&!purchaseQuantity(trip,MATERIALS)){
      if(trip.foodSpoiled)add('On the way','Spoiled food order','No usable food is left in it.');
      continue;
    }
    const cargo=trip.shipments||trip.project?'Building supplies':trip.material?.replaceAll('_',' ')||'Supplies';
    add('On the way',cargo[0].toUpperCase()+cargo.slice(1),(trip.phase?trip.phase[0].toUpperCase()+trip.phase.slice(1):'Supplier delivery')+'. Available after unloading.');
  }
  for(const a of s.community?.arrivals||[])add('Day '+(a.day+1),names[a.id]+' moves in','A bed is kept for them.');
  const groups=new Map();
  for(const e of upcomingMilestones(s,7,{projects:PROJECTS}).filter(e=>e.withinSkip)){
    if(!e.group){add(milestoneTime(e),e.title,e.detail);continue;}
    if(!groups.has(e.group)){
      groups.set(e.group,{now:0,later:0,row:coming.length});
      add(milestoneTime(e),e.group+' ready to harvest','');
    }
    const g=groups.get(e.group);
    if(e.remaining)g.later++;else g.now++;
    coming[g.row].detail=[g.now&&counted(g.now,'bed')+' ready now',g.later&&(g.now?g.later+' more':counted(g.later,'bed'))+' during the week'].filter(Boolean).join(' · ');
  }
  return {money,food,coming};
}
