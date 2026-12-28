import {quantityText} from './material-measures.js';
import {FOOD_DAYS} from './food-storage.js';
import {buyerQuote,BUYERS} from './local-market.js';
import {priceFactor} from './goodwill.js';
import {activeTrips,boughtItems} from "./trip-state.js";
import {ECONOMY_REFERENCE,tripEstimate} from "./economy-reference.js";
import {materialMeasure as cargoUnit} from './material-measures.js';
// Trade quantities remain the existing authored packs. Their cargo measurements
// are explicit approximations, not a silent conversion of existing save stock.
export const TRADE_RULES={version:1,cargoKg:350,cargoM3:1.2,batchesPerBuyerDay:8,dispatchAfter:40};
export {materialMeasure as cargoUnit} from './material-measures.js';
export function cargoSize(items){return Object.entries(items).reduce((a,[id,n])=>{const u=cargoUnit(id);a.kg+=n*u.kg;a.m3+=n*u.m3;return a;},{kg:0,m3:0});}
export function fitsCargo(items,limits=TRADE_RULES){const c=cargoSize(items);return c.kg<=limits.cargoKg+1e-8&&c.m3<=limits.cargoM3+1e-8;}
export const TRUCK_LIMITS={cargoKg:5000,cargoM3:12};
// Project orders too large for one car load come on a supplier truck instead of repeated resident trips.
export function projectFreight(s,projects){
 const items={};for(const p of projects)for(const [id,n]of Object.entries(p.pendingMaterials||{}))if(n>0)items[id]=(items[id]||0)+n;
 const truck=!!s.deliveryOnly||!fitsCargo(items);
 const limits=truck?TRUCK_LIMITS:TRADE_RULES;
 const manifest=blueprintManifest(projects,limits);
 return {truck,limits,manifest,fare:truck?deliveryFare(s,manifest):tripEstimate(s.worldSettings?.town).cost};
}
export function tradeDay(s){return Math.floor((540+s.time*.45)/1440);}
// A supplier shares a route between small orders. Bill the larger of the
// stop minimum and the share of the truck occupied by this actual shipment.
export function deliveryFare(s,manifest){
 const q=tripEstimate(s.worldSettings?.town),t=ECONOMY_REFERENCE.transport;
 let kg=0,m3=0;
 for(const part of manifest||[]){
  const size=cargoSize(part.items);
  kg+=size.kg;m3+=size.m3;
 }
 const share=Math.max(kg/TRUCK_LIMITS.cargoKg,m3/TRUCK_LIMITS.cargoM3);
 const minimum=t.smallDrop+q.km*t.dropPerKm;
 const full=t.truckHandling+q.oneWayKm*t.truckPerKm;
 return Math.round(Math.max(minimum,share*full)*100)/100;
}
export function transportCost(s){return s.deliveryOnly?deliveryFare(s):tripEstimate(s.worldSettings?.town).cost;}
// Quotes are locked when packed. A cancelled automatic lot stays home for
// the rest of the market day, even if the next planner sees the same excess.
export function saleCancelledToday(s,id,day=tradeDay(s)){
 return !!s.trade?.orders.some(o=>o.material===id&&o.cancelledDay===day);
}
export function ensureTrade(s){return s.trade??={version:1,nextId:1,orders:[],market:{},dispatchAt:0};}
export function pendingExports(s){return (s.trade?.orders||[]).filter(o=>o.status==='queued');}
// Keep the order in the ledger until the carrier is home, including after
// payment and when only part of a perishable batch is coming back.
const baskets=s=>(s.people||[]).map(r=>r.outsideWork).filter(work=>work?.exports!==undefined);
const aboardIds=s=>new Set([...activeTrips(s),...baskets(s)].flatMap(trip=>trip.exports||[]));
const activeOrder=(o,aboard)=>o.status==='queued'||o.status==='loaded'||o.returnFood||aboard.has(o.id);
export function exportSlots(s){
 const free=Math.max(0,32-pendingExports(s).length),orders=s.trade?.orders;
 if(!orders||orders.length+free<=100)return free;
 // Small batches can fill the entire history while drivers are still boarding.
 const aboard=aboardIds(s);
 return Math.min(free,100-orders.filter(o=>activeOrder(o,aboard)).length);
}
export function tradeQuote(s,id,materials,count,protect=0){
 const item=materials[id],t=ensureTrade(s),day=tradeDay(s),market=t.market[id],sold=market?.day===day?market.units:0;
 if(!item?.quantity||!item.price)return {error:'This resource cannot be traded.'};
 const quantity=Math.min(item.quantity,Math.floor(count(s,id)-protect));
 if(quantity<=0)return {error:'No unreserved stock available to sell.'};
 const buyer=buyerQuote(id,item,sold,quantity,priceFactor(s));
 if(sold+quantity>buyer.capacity)return {error:'The local buyer has enough for today. Demand returns tomorrow.'};
 if(!fitsCargo({[id]:quantity}))return {error:'This batch needs a larger delivery vehicle.'};
 if(!exportSlots(s))return {error:'The sale queue is full.'};
 return {quantity,cents:buyer.cents,buyer:buyer.buyer,day,error:''};
}
export function reserveExport(s,id,materials,count,change,protect=0){
 const quote=tradeQuote(s,id,materials,count,protect);if(quote.error)return false;
 const t=ensureTrade(s);const foodLots=change(s,id,-quote.quantity);
 if(t.market[id]?.day!==quote.day)t.market[id]={day:quote.day,units:0};
 t.market[id].units+=quote.quantity;
 t.orders.push({id:t.nextId++,material:id,quantity:quote.quantity,cents:quote.cents,buyer:quote.buyer,status:'queued',created:s.time,marketDay:quote.day,...(foodLots?.length?{foodLots}: {})});
 const aboard=aboardIds(s),history=[],active=[];
 for(const order of t.orders)(activeOrder(order,aboard)?active:history).push(order);
 t.orders=[...history.slice(Math.max(0,t.orders.length-100)),...active];
 if(!t.dispatchAt)t.dispatchAt=s.time+TRADE_RULES.dispatchAfter;
 return true;
}
export function cancelExport(s,id,change){
 const t=ensureTrade(s),o=t.orders.find(o=>o.id===id&&o.status==='queued');if(!o)return false;
 change(s,o.material,o.quantity,o.foodLots);o.status='cancelled';
 if(o.surplus)o.cancelledDay=tradeDay(s);
 if(!pendingExports(s).length)t.dispatchAt=0;
 const m=t.market[o.material];if(m?.day===o.marketDay)m.units=Math.max(0,m.units-o.quantity);
 return true;
}
// A commuter can take one light shopping basket on the bus or bicycle.
const BASKET={cargoKg:5,cargoM3:.015};
const shareable=o=>o.surplus&&o.holdForPickup&&Array.isArray(o.foodLots);
const firstExpiry=o=>o.foodLots?.reduce((first,l)=>Math.min(first,l.expires),Infinity)??Infinity;
export function loadMarketBasket(s,work){
 if(work.favour||!s.trade||work.exports)return;
 packExports(s,work,{},BASKET);
}
export function loadExports(s,trip,base={}){
 trip.exports??=[];
 return packExports(s,trip,base,TRADE_RULES);
}
function packExports(s,trip,base,limits){
 const t=ensureTrade(s),cargo={...base};
 // Boarding can last long enough for food to spoil. Keep its cargo
 // slot reserved until unloading, just as on the saved outbound manifest.
 if(trip.exports?.length){
  const loaded=new Set(trip.exports);
  for(const o of t.orders)if(loaded.has(o.id)&&(o.status==='loaded'||o.returnFood)){
   cargo[o.material]=(cargo[o.material]||0)+o.quantity;
  }
 }
 let waiting=false;
 const used=cargoSize(cargo);
 // Stable ordering preserves the queue for identical deadlines and dry goods.
 for(const o of pendingExports(s).sort((a,b)=>firstExpiry(a)-firstExpiry(b))){
  if(limits===BASKET&&!shareable(o)){waiting=true;continue;}
  const unit=cargoUnit(o.material),kg=unit.kg*o.quantity,m3=unit.m3*o.quantity;
  if(used.kg+kg>limits.cargoKg+1e-8||used.m3+m3>limits.cargoM3+1e-8){waiting=true;continue;}
  used.kg+=kg;used.m3+=m3;
  cargo[o.material]=(cargo[o.material]||0)+o.quantity;
  o.status='loaded';(trip.exports??=[]).push(o.id);
 }
 if(!waiting)t.dispatchAt=0;
 return cargo;
}
import {saleOfFood} from './meal-evidence.js';
export function settleExports(s,trip,transact,format=quantityText){
 if(trip.tradeSettled)return;
 const orders=(trip.exports||[]).map(id=>s.trade?.orders.find(o=>o.id===id)).filter(o=>o?.status==='loaded');
 // Advance days can reach town between storage ticks. Let storage account
 // for expired lots and mark any surviving food to bring home before paying.
 if(orders.some(o=>firstExpiry(o)<=s.time))return;
 for(const o of orders){
  transact(s,o.cents/100,'sales',`Sold ${format(o.material,o.quantity)} in town`);
  o.status='sold';o.settled=s.time;
  saleOfFood(s,o.material,o.quantity);
 }
 trip.tradeSettled=true;
}
export function validTrade(s,materials){
 const workTrips=baskets(s),t=s.trade;if(t===undefined)return !workTrips.length;
 if(!t||t.version!==1||!Number.isInteger(t.nextId)||t.nextId<1||!Array.isArray(t.orders)||t.orders.length>100||!t.market||!Number.isFinite(t.dispatchAt)||t.dispatchAt<0)return false;
 const ids=new Set();for(const o of t.orders){if(!o||(o.buyer!==undefined&&!BUYERS[o.buyer])||!Number.isInteger(o.id)||o.id<1||o.id>=t.nextId||ids.has(o.id)||!materials[o.material]?.quantity||(!Number.isInteger(o.quantity)||o.quantity<=0||o.quantity>materials[o.material].quantity)||!Number.isSafeInteger(o.cents)||o.cents<0||!['queued','loaded','sold','cancelled','spoiled'].includes(o.status)||!Number.isFinite(o.created)||o.created<0||!Number.isInteger(o.marketDay)||o.marketDay<0)return false;ids.add(o.id);}
 for(const o of t.orders){
  if([o.surplus,o.holdForPickup,o.manualDispatch].some(v=>v!==undefined&&typeof v!=='boolean'))return false;
  if(o.cancelledDay!==undefined&&(o.status!=='cancelled'||!Number.isInteger(o.cancelledDay)||o.cancelledDay<0))return false;
 }
 for(const [id,m]of Object.entries(t.market))if(!materials[id]?.quantity||!m||!Number.isInteger(m.day)||m.day<0||!Number.isInteger(m.units)||m.units<0)return false;
 const assigned={};for(const part of s.delivery?.shipments||[])for(const [id,n]of Object.entries(part.items))assigned[part.project+':'+id]=n;
 for(const trip of activeTrips(s))if(trip.shipments!==undefined){
 const list=trip.shipments;if(!Array.isArray(list)||list.length>512)return false;
 const cargo={},seen=new Set();for(const part of list){const p=s.projects.find(p=>p.id===part.project);if(!p?.pendingMaterials||seen.has(part.project)||!part.items||!Object.keys(part.items).length)return false;seen.add(part.project);
 for(const [id,n]of Object.entries(part.items)){if(!materials[id]||!Number.isFinite(n)||n<=0||n>(p.pendingMaterials[id]||0))return false;cargo[id]=(cargo[id]||0)+n;const key=part.project+':'+id;assigned[key]=(assigned[key]||0)+n;if(assigned[key]>(p.pendingMaterials[id]||0))return false;}}
 if(!fitsCargo(cargo))return false;
 }
 const carriers=[...activeTrips(s),...workTrips];
 const allExports=carriers.flatMap(t=>t.exports||[]);
 if(new Set(allExports).size!==allExports.length)return false;
 if(t.orders.some(o=>(o.status==='loaded'||o.returnFood)&&!allExports.includes(o.id)))return false;
 if(t.orders.some(o=>o.returnFood!==undefined&&(typeof o.returnFood!=='boolean'||(o.returnFood&&(o.status!=='spoiled'||!Array.isArray(o.foodLots))))))return false;
 for(const trip of carriers){
  const basket=workTrips.includes(trip);
  const exports=trip.exports??[];if(!Array.isArray(exports))return false;
  if(basket&&(!exports.length||trip.favour))return false;
  if(exports.some(id=>!t.orders.some(o=>o.id===id&&['loaded','sold','spoiled'].includes(o.status))))return false;
  const outbound={};
  for(const id of exports){
   const o=t.orders.find(o=>o.id===id);
   if(basket&&(!shareable(o)||(o.status==='sold'&&!trip.tradeSettled)))return false;
   outbound[o.material]=(outbound[o.material]||0)+o.quantity;
  }
  if(!fitsCargo(outbound,basket?BASKET:TRADE_RULES))return false;
  if(trip.tradeSettled&&exports.some(id=>!['sold','spoiled'].includes(t.orders.find(o=>o.id===id).status)))return false;
  if(trip.saleOnly!==undefined&&typeof trip.saleOnly!=='boolean')return false;
  if(trip.tradeSettled!==undefined&&typeof trip.tradeSettled!=='boolean')return false;
 }
 return true;
}

export function blueprintManifest(projects,limits=TRADE_RULES){
 const shipments=[];
 let kg=0,m3=0;
 for(const p of projects){
  const items={};
  for(const [id,amount]of Object.entries(p.pendingMaterials||{})){
   const u=cargoUnit(id);
   const room=Math.min((limits.cargoKg-kg)/u.kg,(limits.cargoM3-m3)/u.m3);
   const take=Math.min(amount,Math.floor(room+1e-8));
   if(take>0){items[id]=take;kg+=take*u.kg;m3+=take*u.m3;}
  }
  if(Object.keys(items).length)shipments.push({project:p.id,items});
 }
 return shipments;
}
export function receiveBlueprintShipment(s,trip){
 for(const shipment of trip.shipments||[]){const p=s.projects.find(p=>p.id===shipment.project);if(!p?.pendingMaterials)continue;
 for(const [id,n]of Object.entries(shipment.items)){p.pendingMaterials[id]-=n;if(p.pendingMaterials[id]<=0)delete p.pendingMaterials[id];}
 if(!Object.keys(p.pendingMaterials).length)delete p.pendingMaterials;
 }
}

export function returnPickup(s){return s.deliveryOnly?null:activeTrips(s).find(t=>t.saleOnly&&!t.tradeSettled&&['boarding','outbound','away'].includes(t.phase));}
// Whoever is already driving to town can be asked to bring something else back, until they set off
// for home. A car still at camp may yet be repacked with building parts, so those wait until it leaves.
export const canAdd=t=>!t.saleOnly&&(t.also?.length||0)<32&&(t.project||t.shipments?['outbound','away']:['boarding','outbound','away']).includes(t.phase);
// Food keeps its own dated lots and is not added this way.
export function openTrip(s,id,materials){
 const item=materials[id];
 if(s.deliveryOnly||!item?.quantity||FOOD_DAYS[id])return null;
 return activeTrips(s).find(t=>{
  if(!canAdd(t))return false;
  const cargo=boughtItems(t,materials);
  for(const part of t.shipments||[])for(const [key,n] of Object.entries(part.items))cargo[key]=(cargo[key]||0)+n;
  cargo[id]=(cargo[id]||0)+item.quantity;
  return fitsCargo(cargo);
 })||null;
}
export function pickupFare(s,id,materials){return returnPickup(s)||id&&openTrip(s,id,materials)?0:transportCost(s);}
// Transport for several packs, {material: packs}. One drive brings all that fits in the car, and a
// drive already under way costs nothing more. A supplier truck charges for every order.
export function errandFare(s,packs,materials){
 const wanted=Object.entries(packs).filter(([,n])=>n>0);
 if(!wanted.length)return 0;
 if(s.deliveryOnly)return wanted.reduce((n,[,count])=>n+count,0)*transportCost(s);
 const {kg,m3}=cargoSize(Object.fromEntries(wanted.map(([id,n])=>[id,n*materials[id].quantity])));
 const drives=Math.max(1,Math.ceil(Math.max(kg/TRADE_RULES.cargoKg,m3/TRADE_RULES.cargoM3)-1e-8));
 const riding=wanted.every(([id])=>!pickupFare(s,id,materials));
 return (drives-(riding?1:0))*transportCost(s);
}

// Allow enough whole orders to feed everyone for a day, even if each needs
// its own trip. A manually chosen limit (including zero) always wins.
export function foodPurchaseLimit(s,item){
 const packs=Math.ceil(s.people.length*3/item.quantity);
 return s.foodPurchaseBudget??Math.ceil(packs*(item.price+transportCost(s))/10)*10;
}
