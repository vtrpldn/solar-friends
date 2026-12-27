import {brl} from './money.js';
import {quantityText} from './material-measures.js';
import {tradeDay} from './physical-trade.js';
import {purchaseQuantity} from './trip-state.js';
import {FOOD_DAYS} from './food-storage.js';

function cargoText(orders, materials, limit=Infinity) {
  const totals={};
  for(const o of orders)totals[o.material]=(totals[o.material]||0)+o.quantity;
  const items=Object.entries(totals);
  const labels=items.slice(0,limit).map(([id,n])=>quantityText(id,n)+' '+materials[id].name.toLowerCase());
  if(items.length>limit)return labels.join(', ')+' and '+(items.length-limit)+' more';
  return labels.join(', ');
}
const gross=orders=>brl(orders.reduce((n,o)=>n+o.cents,0)/100);

// A car can sell its load and collect supplies on the same trip. The return
// purchase changes trip.material, so look up the sales by their manifest IDs.
export function marketJourney(s,trip,materials,commuting=false) {
  if(!trip?.exports?.length)return '';
  const orders=(s.trade?.orders||[]).filter(o=>trip.exports.includes(o.id));
  const sold=orders.filter(o=>o.status==='sold');
  const loaded=orders.filter(o=>o.status==='loaded');
  if(commuting){
    if(sold.length)return 'Sold '+cargoText(sold,materials,1)+' for '+gross(sold);
    return loaded.length?'Taking '+cargoText(loaded,materials,1)+' to market on the way to work':'';
  }
  const count=purchaseQuantity(trip,materials);
  const pickup=trip.shipments||trip.project?'building supplies':
    count?quantityText(trip.material,count)+' '+materials[trip.material].name.toLowerCase():'';
  if(sold.length){
    const returning=trip.phase==='unloading'
      ? trip.toCar?'Collecting the next load':pickup?'Unloading '+pickup:'Back from market'
      : pickup?'Returning with '+pickup:'Returning from market';
    return returning+' · Sold '+cargoText(sold,materials,1)+' for '+gross(sold);
  }
  if(!loaded.length)return '';
  const cargo=cargoText(loaded,materials,2);
  const activity=trip.phase==='away'?'Selling '+cargo+' in town':'Taking '+cargo+' to market';
  return activity+(pickup?' · Collecting '+pickup:'');
}

// Separate market cargo from other pantry commitments so the same batch
// never appears as both a sale and a second delivery or kitchen reservation.
export function foodMarket(s,materials,ownership) {
  const groups={loaded:[],queued:[],held:[],sold:[]};
  const today=tradeDay(s);
  for(const o of s.trade?.orders||[]){
    if(!FOOD_DAYS[o.material])continue;
    if(o.status==='queued'){
      groups[o.holdForPickup?'held':'queued'].push(o);
      ownership[o.material].reserved-=o.quantity;
    }else if(o.status==='loaded'){
      groups.loaded.push(o);
      ownership[o.material].transit-=o.quantity;
    }else if(o.status==='sold'&&tradeDay({time:o.settled})===today)groups.sold.push(o);
  }
  const labels={loaded:'On the way',queued:'Queued for town',held:'Waiting to share a trip',sold:'Sold today'};
  const rows=[];
  for(const [key,orders] of Object.entries(groups)){
    if(orders.length)rows.push([labels[key],cargoText(orders,materials)]);
  }
  return {rows,sales:groups.sold.length?gross(groups.sold):''};
}
