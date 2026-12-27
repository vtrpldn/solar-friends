import {targetReserves} from './building-policy.js';
import {FOOD_SERVINGS,foodPortions,reserveDays} from './food-storage.js';
import {stockClaims} from './stock-claims.js';
import { protectedEquipment } from './equipment.js';
import {buyerQuote} from './local-market.js';
import {priceFactor} from './goodwill.js';
import {exportSlots,saleCancelledToday} from './physical-trade.js';
// Shared by the simulation and the resource dialog; policies never create stock.
export const WORK_GROUPS={food:'Food & water',maintenance:'Sanitation & maintenance',production:'Production & harvesting',construction:'Construction'};
export function economyPolicies(s){
 s.economyPolicies??={sales:{},work:{food:3,maintenance:3,production:2,construction:2,essentialWorkers:1,productionWorkers:1}};
 return s.economyPolicies;
}
export function workGroup(op,recipes){return op.water?(op.water.service?'maintenance':'food'):(Object.keys(recipes[op.recipe]?.output||{}).some(id=>FOOD_SERVINGS[id])?'food':'production');}
export function protectedStock(s,id,recipes,target=0){
 const policy=economyPolicies(s).sales[id];let reserve=Math.max(target,policy?.keep||0);
 if(FOOD_SERVINGS[id]){const others=foodPortions(s)-Math.floor((s.materials[id]||0)/FOOD_SERVINGS[id]);reserve=Math.max(reserve,Math.max(0,Math.ceil(s.people.length*3*reserveDays(s))-others)*FOOD_SERVINGS[id]);}
 // Keep the chosen reserve on top of what waiting work is about to collect.
 return Math.max(reserve+(stockClaims(s,recipes)[id]||0),protectedEquipment(s,id));
}
export function salePreview(s,id,materials,recipes,count,reserves){
 const item=materials[id],p=economyPolicies(s).sales[id],stock=count(s,id);
 if(!item?.quantity||!item.price||!p)return {quantity:0,revenue:0,reserve:0,reason:'No sale policy'};
 const targets=reserves??targetReserves(s,s.projects||[],recipes);
 const reserve=protectedStock(s,id,recipes,targets[id]),day=Math.floor((540+s.time*.45)/1440);
 if(saleCancelledToday(s,id,day))return {quantity:0,revenue:0,reserve,day,reason:'Sale cancelled today. Offers resume tomorrow'};
 const sold=p.day===day?p.sold||0:0,limit=p.daily>0?Math.max(0,p.daily-sold):Infinity;
 const quantity=stock>Math.max(p.above,reserve)?Math.floor(Math.min(Math.max(0,stock-reserve),limit)/item.quantity)*item.quantity:0;
 const market=s.trade?.market?.[id],used=market?.day===day?market.units:0;
 const slots=exportSlots(s),remaining=buyerQuote(id,item,used).remaining;
 const accepted=Math.min(quantity,item.quantity*slots,Math.floor(remaining/item.quantity)*item.quantity);
 // Reservations are made one whole batch at a time, just as the preview shows.
 let cents=0;
 for(let n=0;n<accepted;n+=item.quantity)cents+=buyerQuote(id,item,used+n,item.quantity,priceFactor(s)).cents;
 return {quantity:accepted,revenue:cents/100,reserve,day,reason:accepted?'Ready to sell':!slots?'Sale queue full':quantity?'Buyer demand exhausted':stock<=Math.max(p.above,reserve)?'Reserve protected':'Daily limit or batch size'};
}
export function validatePolicies(s,materials){
 if(!s.projects.every(p=>p.stockTarget===undefined||(Number.isInteger(p.stockTarget)&&p.stockTarget>=0&&p.stockTarget<=10000)))return false;
 if(s.economyPolicies===undefined)return true;
 const p=s.economyPolicies;if(!p||!p.sales||!p.work||![...Object.keys(WORK_GROUPS),'essentialWorkers','productionWorkers'].every(k=>Number.isInteger(p.work[k])))return false;
 if(p.work.essentialWorkers+p.work.productionWorkers>s.people.length)return false;
 for(const [key,n]of Object.entries(p.work))if(![...Object.keys(WORK_GROUPS),'essentialWorkers','productionWorkers'].includes(key)||!Number.isInteger(n)||n<0||n>(key.endsWith('Workers')?s.people.length:3))return false;
 for(const [id,v]of Object.entries(p.sales))if(!materials[id]?.quantity||!v||typeof v.enabled!=='boolean'||!['keep','above','daily'].every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<=100000)||v.above<v.keep||['day','sold'].some(k=>v[k]!==undefined&&(!Number.isInteger(v[k])||v[k]<0)))return false;
 return s.projects.every(p=>p.stockTarget===undefined||(Number.isInteger(p.stockTarget)&&p.stockTarget>=0&&p.stockTarget<=10000));
}
