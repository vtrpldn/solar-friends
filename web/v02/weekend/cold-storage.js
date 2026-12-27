import {nodeIndex} from './wild-land.js';
import {amount, outOf} from './amounts.js';
import {materialMeasure} from './material-measures.js';
import {ensureFoodStorage,FOOD_DAYS} from './food-storage.js';
import {COLD_STORAGE,poweredCooler as powered,coolingOrder} from './food-preservation.js';
export {COLD_STORAGE};
const ids=Object.keys(FOOD_DAYS);
export function coolingStatus(s){
 const nodes=(s.infrastructure?.nodes?nodeIndex(s.infrastructure).live:[]).filter(n=>n.coldStorage);
 const count=nodes.filter(powered).length;
 const occupied=Object.entries(s.foodStorage?.lots||{}).reduce((n,[id,lots])=>n+lots.filter(l=>l.chilled).reduce((a,l)=>a+l.n*materialMeasure(id).m3*1000,0),0);
 return {installed:nodes.length,powered:count,capacity:count*COLD_STORAGE.litres,occupied};
}
export function coolStoredFood(s,dt,nodes){
 if(s.mode==='sandbox')return;
 // The UI needs total occupied litres. Allocation only needs powered capacity.
 nodes??=s.infrastructure?.nodes?nodeIndex(s.infrastructure).live:[];
 const room=new Map();
 for(const n of nodes)if(powered(n))room.set(n.id,COLD_STORAGE.litres);
 const f=ensureFoodStorage(s);
 if(!room.size){
  for(const id of ids)for(const lot of f.lots[id])lot.chilled=false;
  return;
 }
 const candidates=[];
 for(const id of ids)for(const lot of f.lots[id]){
  if(lot.site&&room.has(lot.site)&&!lot.preserved&&lot.expires>s.time-dt)candidates.push({id,lot});else lot.chilled=false;
 }
 candidates.sort(coolingOrder(s.foodPolicy?.coolingPriority));
 for(const {id,lot}of candidates){
  const litres=materialMeasure(id).m3*1000;
  const left=room.get(lot.site);
  const amount=Math.min(Math.floor((left+1e-9)/litres),lot.n);
  room.set(lot.site,left-amount*litres);
  if(amount>0&&amount<lot.n){f.lots[id].push({...lot,n:lot.n-amount,chilled:false});lot.n=amount;}
  lot.chilled=amount>0;
  if(lot.chilled)lot.expires+=dt*(1-COLD_STORAGE.agingRate);
 }
 // Cooling changes deadlines; consumption must still choose earliest expiry.
 for(const id of ids)if(f.lots[id].length>1)f.lots[id].sort((a,b)=>a.expires-b.expires);
}
export function coolingText(s){
 const c=coolingStatus(s);
 const awaiting=c.powered&&!c.occupied&&s.mode!=='sandbox'?' Powered and waiting for food.':'';
 return `${c.powered} / ${c.installed} cold stores powered · ${outOf(c.occupied,c.capacity,'L')} of powered space used (${amount(c.installed*COLD_STORAGE.litres)} L installed).${awaiting} Residents carry fresh food to powered kitchens. Chilled food ages at one-quarter speed after delivery. Dried provisions do not use cooling space.`;
}
