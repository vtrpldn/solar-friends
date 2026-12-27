// A quote, never a reservation. Use the same split, fare and cents as automatic shopping.
import {counted} from './amounts.js';
import {foodOrderQuote,usefulFoodOrder,groceryBlocker,PROJECTS,PROCESSES,MATERIALS} from './simulation.js';
import {foodPortions,foodReserve,countPortions} from './food-storage.js';
import {inboundFood,pantryForecast} from './food-planning.js';
import {purchaseQuantity} from './trip-state.js';
import {dayShiftOffer} from './outside-work.js';
import {brl} from './money.js';
import {plannedFood,weekAhead,weekAheadText} from './money-ahead.js';
import {upcomingMilestones,milestoneTime} from './time-skip-milestones.js';
import {financeForecast} from './finances.js';
import {spendableMoney,collectionBudget} from './procurement-budget.js';

export function provisions(s){
  const incoming=inboundFood(s);
  // Forecasting can initialize missing lots on older villages.
  const copy={...s,materials:{...s.materials},foodStorage:structuredClone(s.foodStorage)};
  const planned=plannedFood(copy,PROJECTS,PROCESSES);
  const plan=pantryForecast(copy,s.foodReserveDays,planned);
  const ready=foodPortions(s),moving=foodReserve(s)-ready;
  const stock=counted(ready,'portion')+' in stores · '+moving+' more moving between stores · '+counted(incoming.length,'incoming food order')+'. '+
    counted(s.people.length,'person usually needs','people usually need')+' '+s.people.length*3+' portions a day.';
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
  if(cooking)lines.push('Residents can cook '+cooking+' more portions from crops in stores. Groceries wait for those.');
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

export function outlook(s){
  const result=[];
  if(s.mode!=='sandbox'){
    const f=financeForecast({...s,finances:{...s.finances}});
    const freight=collectionBudget(s).cost;
    result.push('Savings '+brl(s.money)+' · protected freight '+(Number.isFinite(freight)?brl(freight):'unresolved')+' · spendable '+brl(spendableMoney(s))+'.');
    result.push(weekAheadText(s,weekAhead(s,PROJECTS,PROCESSES,MATERIALS)));
    result.push(f.days?'By past days alone, '+brl(f.low)+' to '+brl(f.high)+' after a week if the lowest or highest daily operating result repeats. Based on '+f.days+' complete days, excluding construction.':'No complete days of operating records yet.');
    result.push(counted(foodPortions(s),'portion')+' in stores · '+counted(inboundFood(s).length,'food order')+' in transit.');
    const supply=pantryForecast({...s,materials:{...s.materials},foodStorage:structuredClone(s.foodStorage)},7);
    result.push(supply.served+' of '+supply.target+' portions over seven days at even use, allowing for known deliveries and expiry. No future cooking, cooling, shopping or harvests assumed.');
    const offers=s.people.map(r=>({...dayShiftOffer(s,r),name:r.name}));
    const available=offers.filter(o=>o.available).sort((a,b)=>a.day-b.day);
    const pending=offers.filter(o=>['queued','outbound','away','inbound'].includes(o.status));
    for(const o of [...pending,...available.slice(0,1)]){
      result.push(o.name+' · '+o.job+' · Day '+(o.day+1)+' · '+o.hours+' hours · '+brl(o.pay)+' gross less '+brl(o.fare)+' travel, '+brl(o.pay-o.fare)+' net if completed. '+o.reason);
    }
    if(!available.length&&!pending.length&&offers.length)result.push('No current shift offer. '+offers[0].name+' · '+offers[0].reason);
    result.push('Offers, listed exports and harvests are conditional. They are not added to this estimate.');
  }
  for(const trip of [s.trip,s.secondTrip,s.delivery]){
    if(trip&&!trip.saleOnly&&!trip.project&&!trip.shipments&&!purchaseQuantity(trip,MATERIALS)){
      if(trip.foodSpoiled)result.push('Spoiled in transit · no usable food left in this order.');
      continue;
    }
    if(trip&&!trip.saleOnly)result.push('Incoming · '+(trip.shipments||trip.project?'building supplies':trip.material?.replaceAll('_',' ')||'supplies')+' · '+(trip.phase||'supplier delivery')+'. Available after unloading.');
  }
  for(const e of upcomingMilestones(s,7,{projects:PROJECTS}).filter(e=>e.withinSkip))
    result.push(e.title+' · '+milestoneTime(e)+' · '+e.detail);
  return result;
}
