import {mealAllowance} from './food-storage.js';
import {buyerQuote} from './local-market.js';
import {protectedStock} from './economy-policies.js';
import {pendingExports,reserveExport,tradeDay,TRADE_RULES,transportCost} from './physical-trade.js';
import {townDuration} from './world-settings.js';
import {DRIVE_DURATION} from './town-trip.js';
import {HOUR,calendar} from './weather.js';

// Quotes are locked when packed. A cancelled automatic lot stays home for
// the rest of the market day, even if the next planner sees the same excess.
export function saleCancelledToday(s,id,day=tradeDay(s)){
  return s.trade?.orders.some(o=>o.material===id && o.cancelledDay===day);
}

export function marketOpen(s){
  const {hour}=calendar(s.time);
  return hour>=7 && hour<18;
}

function marketWindow(s){
  const {hour}=calendar(s.time);
  const wait=hour<7?7-hour:hour>=18?31-hour:0;
  // Trips settle when the return leg begins. Even a driver already at
  // the car cannot sell a lot that expires before then.
  const travel=townDuration(s.worldSettings?.town)-DRIVE_DURATION;
  const earliest=s.time+wait*HOUR+travel;
  const closing=s.time+(18-hour)*HOUR;
  const nextMorning=s.time+(31-hour)*HOUR+travel;
  return {earliest,closing,nextMorning};
}

export function packSurplus(s,excess,materials,count,change,report,pools){
  const entries=Object.entries(excess);
  if(!entries.length)return;
  const day=tradeDay(s),{earliest}=marketWindow(s);
  for(const [id,units] of entries){
    if(saleCancelledToday(s,id,day))continue;
    const stock=count(s,id),policy=s.economyPolicies?.sales[id];
    // Only player-enabled rules apply. Opening the trade panel alone can
    // create default settings for an item.
    let available=units;
    if(policy?.enabled){
      if(stock<=policy.above)continue;
      if(policy.day!==day){policy.day=day;policy.sold=0;}
      available=Math.min(available,stock-protectedStock(s,id),
        policy.daily>0?policy.daily-(policy.sold||0):Infinity);
    }
    const market=s.trade?.market[id],sold=market?.day===day?market.units:0;
    const demand=buyerQuote(id,materials[id],sold).remaining;
    // Don't let a single doomed lot spoil a mixed delivery. Leave that lot
    // on the shelf for immediate use and keep its original expiry.
    const tooLate=s.foodStorage.lots[id].reduce((n,l)=>n+(l.expires<=earliest?l.n:0),0);
    let left=Math.floor(Math.min(demand,available,units-tooLate)),reserved=0;
    const allowance=id==='meals'&&pools?mealAllowance(s,pools,earliest):null;
    if(allowance)left=Math.min(left,allowance.fresh+allowance.preserved);
    const take=(state,key,n)=>change(state,key,n,undefined,'transfer',{expiresAfter:earliest,mealAllowance:allowance});
    while(left>0 && reserveExport(s,id,materials,count,take,count(s,id)-left)){
      const order=s.trade.orders.at(-1);
      order.surplus=true;
      left-=order.quantity;
      reserved+=order.quantity;
    }
    if(!reserved)continue;
    if(policy?.enabled)policy.sold=(policy.sold||0)+reserved;
    report(id,reserved);
  }
}

// A light basket can travel with a commuter or an outbound supply car.
// Only pay for another car if the sale covers fuel. Normally wait for the
// harvesters, but leave while there is still time to reach today's market.
export function planSurplusTrip(s){
  if(!s.trade?.orders.length)return;
  const waiting=pendingExports(s).filter(o=>o.surplus && !o.manualDispatch);
  if(!waiting.length)return;
  const {earliest,closing,nextMorning}=marketWindow(s);
  let first=Infinity,expires=Infinity,cents=0;
  for(const order of waiting){
    if(!order.foodLots?.length)continue;
    const deadline=Math.min(...order.foodLots.map(l=>l.expires));
    if(deadline<=earliest)continue;
    first=Math.min(first,order.created);
    expires=Math.min(expires,deadline);
    cents+=order.cents;
  }
  const loading=TRADE_RULES.dispatchAfter+HOUR/2;
  const urgent=expires<=earliest+loading ||
    (closing<=s.time+loading && expires<=nextMorning+loading);
  const gathering=s.time-first<2*HOUR && s.operations?.some(o=>!o.done && o.farm?.action==='harvest');
  const fuel=Math.round(transportCost({worldSettings:s.worldSettings})*100);
  const send=cents>=fuel && (!gathering || urgent);
  for(const order of waiting){
    if(send)delete order.holdForPickup;
    else order.holdForPickup=true;
  }
  if(send && urgent)s.trade.dispatchAt=Math.min(s.trade.dispatchAt,s.time);
}
