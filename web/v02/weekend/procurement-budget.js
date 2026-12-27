import {activeTrips} from "./trip-state.js";
import {blueprintManifest,projectFreight} from './physical-trade.js';

// Derive commitments from undelivered goods rather than a second mutable wallet.
// An active shipment has already paid its fare and must not reserve it twice.
const cache=new WeakMap();
export function collectionBudget(s,extra={}) {
 if(s.mode==='sandbox')return {trips:0,cost:0};
 // The grid checks spendable cash every tick. Skip manifests and cache
 // serialization when there are no orders to collect.
 const projects=(s.projects||[]).filter(p=>p.pendingMaterials);
 if(!projects.length&&!Object.keys(extra).length)return {trips:0,cost:0};
 return freightBudget(s,projects,extra);
}
function freightBudget(s,projects,extra){
 const tripsInProgress=activeTrips(s);
 const boardingPaid=s.deliveryOnly?0:tripsInProgress.filter(t=>t.phase==='boarding'&&t.shipments).length;
 const pending=projects.map(p=>({id:p.id,pendingMaterials:{...p.pendingMaterials}}));
 if(Object.keys(extra).length)pending.push({id:'new',pendingMaterials:{...extra}});
 const byId=new Map(pending.map(p=>[p.id,p]));
 for(const shipment of [...tripsInProgress.filter(t=>s.deliveryOnly||t.phase!=='boarding'),s.delivery].filter(Boolean).flatMap(t=>t.shipments||[])){
  const p=byId.get(shipment.project);if(!p)continue;
  for(const [id,n]of Object.entries(shipment.items))p.pendingMaterials[id]=Math.max(0,(p.pendingMaterials[id]||0)-n);
 }
 // Legacy trips collect their entire order; their fare was paid on departure.
 for(const trip of tripsInProgress)if(trip.project!==undefined&&!trip.shipments){
  for(const p of pending)if((trip.projects||[trip.project]).includes(p.id))p.pendingMaterials={};
 }
 const key=JSON.stringify([s.worldSettings?.town,!!s.deliveryOnly,pending,boardingPaid]);
 const previous=cache.get(s);if(previous?.key===key)return previous.value;
 const load=manifest=>{
  for(const part of manifest){const p=byId.get(part.project);for(const [id,n]of Object.entries(part.items))p.pendingMaterials[id]-=n;}
  return manifest.length;
 };
 // Cars still boarding have paid their fare and take the first loads.
 for(let i=0;i<boardingPaid;i++)load(blueprintManifest(pending));
 let trips=0,cost=0,truck=false;
 while(pending.some(p=>Object.values(p.pendingMaterials).some(n=>n>0))){
  const freight=projectFreight(s,pending);
  if(!load(freight.manifest))return {trips:Infinity,cost:Infinity};
  trips++;cost+=freight.fare;truck||=freight.truck;
 }
 const value={trips,cost:Math.round(cost*100)/100,...(truck?{truck}:{})};cache.set(s,{key,value});return value;
}
export function spendableMoney(s){return Math.max(0,Math.round((s.money-collectionBudget(s).cost)*100)/100);}
// The cash reserve is for food and bills. Building may only use what is above it.
export function buildingMoney(s){return Math.max(0,Math.round((spendableMoney(s)-(s.expansionReserve??0))*100)/100);}
