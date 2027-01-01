import {platesADay,plateShare} from './family.js';
import {validGroups,sharedPortion,spoilage} from './meal-evidence.js';
export {batchGroups} from './meal-evidence.js';
import {withdraw,putAway,locateShelves} from './stores.js';
import {recordMaterial} from './material-ledger.js';
import {materialMass} from './material-measures.js';
import {ROAD_FOOD,appetite,noteMeal,plateOf} from './diet.js';
import {activeTrips} from "./trip-state.js";
// Authored game shelf lives, not food-safety guidance. One day is 3200 sim seconds.
import {CROPS} from './crops.js';
export const FOOD_DAYS={...Object.fromEntries(Object.entries(CROPS).map(([id,c])=>[id,c.shelf])),food:3,meals:1,eggs:15,milk:1};
// Days of ready food the village holds before shopping or selling. One default
// for the forecast, the grocery planner and the sales reserve.
export const reserveDays=s=>s.foodReserveDays??1.5;
const FOOD_IDS=Object.keys(FOOD_DAYS);
const day=3200;
export function freshLots(s,id,n,recipe,origin,groups){const duration=recipe?.preservedDays?.[id]||recipe?.keepDays?.[id]||FOOD_DAYS[id];return duration&&n>0?[{n,...(origin?{origin}:{}),...(groups?{groups}:{}),expires:s.time+duration*day,...(recipe?.preservedDays?.[id]?{preserved:true}:{})}]:[];}
export function refreshSandboxFood(s){
 if(s.mode==='sandbox'&&s.foodStorage)for(const id of FOOD_IDS)s.foodStorage.lots[id]=freshLots(s,id,s.materials[id]||0);
}
// Friends moving to open land pack dry food for the road, not cooked meals.
const PACKED={preservedDays:{meals:90}};
const packedFor=(s,id)=>id==='meals'&&s.opening&&s.time<day?PACKED:undefined;
export function ensureFoodStorage(s){
 // Older in-memory villages may not yet contain the new crop inventory keys.
 for(const id of FOOD_IDS)if(s.materials[id]===undefined)s.materials[id]=0;
 if(!s.foodStorage)s.foodStorage={version:1,lots:Object.fromEntries(FOOD_IDS.map(id=>[id,freshLots(s,id,s.materials[id]||0,packedFor(s,id),undefined,packedFor(s,id)&&ROAD_FOOD)])),spoiled:{}};
 for(const id of FOOD_IDS)s.foodStorage.lots[id]??=freshLots(s,id,s.materials[id]||0);
 if(s.mode!=='sandbox')locateShelves(s,s.foodStorage);
 return s.foodStorage;
}
function merge(lots){
 const result=[];for(const lot of lots.sort((a,b)=>a.expires-b.expires)){
  // Hour-sized buckets retain the earliest expiry, never making old food fresh.
  const last=result.at(-1);if(last&&JSON.stringify(last.groups)===JSON.stringify(lot.groups)&&JSON.stringify(last.origin)===JSON.stringify(lot.origin)&&last.site===lot.site&&!!last.preserved===!!lot.preserved&&!!last.chilled===!!lot.chilled&&lot.expires-last.expires<day/24)last.n+=lot.n;else result.push({...lot});
 }return result;
}
// Only sell the surplus of each meal type. Expiry still orders eligible lots.
export function mealAllowance(s,pools,after=-Infinity){
 const total={fresh:0,preserved:0},eligible={fresh:0,preserved:0};
 for(const l of ensureFoodStorage(s).lots.meals){
  const key=l.preserved?'preserved':'fresh';
  total[key]+=l.n;
  if(l.expires>after)eligible[key]+=l.n;
 }
 for(const k of Object.keys(total))eligible[k]=Math.min(eligible[k],Math.max(0,total[k]-pools[k]));
 return eligible;
}
export function foodChange(s,id,n,lots,reason='transfer',request){
 const perishable=FOOD_DAYS[id]&&s.mode!=='sandbox';
 if(n<0&&!perishable)withdraw(s,id,-n,request);
 recordMaterial(s,id,n,reason);
 if(id==='wood'){s.wood+=n;return [];}
 if(!FOOD_DAYS[id]||s.mode==='sandbox'){s.materials[id]+=n;refreshSandboxFood(s);return [];}
 const f=ensureFoodStorage(s),taken=[];
 if(n<0){
  // A resident at a particular shelf takes that shelf's oldest stock. For
  // village-wide spending, follow expiry and debit the shelf of each batch.
  const preferred=request?.preferred;
  const batches=f.lots[id];
  // Someone who has picked a plate takes that batch, and only then the next oldest.
  const order=preferred===undefined&&!request?.chosen?batches:[...batches].sort((a,b)=>
    Number(b===request.chosen)-Number(a===request.chosen)||
    Number((b.site||0)===preferred)-Number((a.site||0)===preferred)||
    (request.cooling?Number(!!(a.chilled||a.preserved))-Number(!!(b.chilled||b.preserved)):0));
  let left=-n;
  for(const lot of order){
   if(left<=0)break;
   // Market packing has already discounted lots too old for the journey.
   if(request?.expiresAfter!==undefined && lot.expires<=request.expiresAfter)continue;
   const key=lot.preserved?'preserved':'fresh',limit=request?.mealAllowance;
   const q=Math.min(left,lot.n,limit?.[key]??Infinity);
   if(!q)continue;
   if(limit)limit[key]-=q;
   withdraw(s,id,q,{preferred:lot.site||0,stops:request?.stops});
   const moved={...lot,n:q};delete moved.site;delete moved.chilled;
   taken.push(moved);lot.n-=q;left-=q;
  }
  f.lots[id]=batches.filter(l=>l.n>1e-8);
 }else f.lots[id]=merge([...f.lots[id],...(lots||freshLots(s,id,n))]);
 s.materials[id]+=n;return taken;
}
// Put the physical units and their exact expiry dates on the same shelf.
// If that shelf filled up during the walk, the excess stays at receiving.
export function deliverToStore(s,site,defs,id,n,lots,reason){
 const fresh=FOOD_DAYS[id]&&s.mode!=='sandbox';
 if(fresh)ensureFoodStorage(s);
 const placed=putAway(site,defs,id,n,true);
 if(fresh&&placed){
  const rest=lots?.map(lot=>({...lot}))||freshLots(s,id,n);
  const stored=takeFoodLots(rest,placed);
  for(const lot of stored)lot.site=site.id;
  lots=stored.concat(rest);
 }
 foodChange(s,id,n,lots,reason);
}
export function addOrganicWaste(s,kg){
 const f=ensureFoodStorage(s);const total=(f.wasteRemainderKg||0)+kg,whole=Math.floor(total+1e-9);
 f.wasteRemainderKg=Math.max(0,Math.round((total-whole)*1000000)/1000000);recordMaterial(s,'scraps',whole,'organic residues');s.materials.scraps=(s.materials.scraps||0)+whole;
}
function expire(s,id,lots){
 // Expiring a lot is unusual. Keep the current array until one actually spoils.
 let lost=0;
 for(const lot of lots)if(lot.expires<=s.time)lost+=lot.n;
 const good=lost?lots.filter(l=>l.expires>s.time):lots;
 if(lost){spoilage(s,id,lost);const f=ensureFoodStorage(s);f.spoiled[id]=(f.spoiled[id]||0)+lost;addOrganicWaste(s,materialMass({[id]:lost}));}
 return {good,lost};
}
export function foodStorageStep(s,recipes,materials={}){
 if(s.mode==='sandbox')return;
 const f=ensureFoodStorage(s);
 for(const id of FOOD_IDS){
  if(!f.lots[id].length)continue;
  const batches=f.lots[id];
  const {good,lost}=expire(s,id,batches);
  if(!lost)continue;
  f.lots[id]=good;
  recordMaterial(s,id,-lost,'spoilage');
  for(const lot of batches)if(lot.expires<=s.time)withdraw(s,id,lot.n,{preferred:lot.site||0});
  s.materials[id]-=lost;
 }
 // Perishables keep ageing while walking between two buildings.
 for(const r of s.people||[]){
  const job=r.stockRun;
  if(!job?.picked||!job.lots.length)continue;
  const {good,lost}=expire(s,job.id,job.lots);
  job.lots=good;job.n-=lost;
  if(job.n===0){delete r.stockRun;delete r.handling;r.cargo=false;r.action='idle';r.target=null;r.walk=[];}
 }
 for(const o of s.trade?.orders||[]){
  if(!['queued','loaded'].includes(o.status)&&!o.returnFood)continue;
  if(!FOOD_DAYS[o.material])continue;
  o.foodLots??=freshLots(s,o.material,o.quantity);
  const {good,lost}=expire(s,o.material,o.foodLots);if(!lost)continue;
  o.returnFood=o.status==='loaded'||o.returnFood; o.status='spoiled';o.foodLots=good;
  const quantity=good.reduce((n,l)=>n+l.n,0);if(quantity&&!o.returnFood){foodChange(s,o.material,quantity,good);o.foodLots=[];}
 }
 for(const op of s.operations||[]){
  if(op.done||op.water)continue;const recipe=recipes[op.recipe];if(!recipe)continue;
  // Seed set out to dry has left the larder: it is not fresh food any more.
  if(recipe.kind==='seed-house'&&op.planted&&op.phase!=='return')continue;
  const output=op.phase==='return',items=output?(op.haulRemaining||op.returnItems||op.harvestOutput||recipe.output):(op.input||recipe.input);
  const field=output?'foodOutput':'foodInput';op[field]??=Object.fromEntries(Object.entries(items).filter(([id])=>FOOD_DAYS[id]).map(([id,n])=>[id,freshLots(s,id,n,output?recipe:null)]));
  let spoiled=false;const survivors={};
  for(const [id,lots]of Object.entries(op[field])){const result=expire(s,id,lots);survivors[id]=result.good;spoiled ||= result.lost>0;}
  if(spoiled){
   op.returnItems=Object.fromEntries(Object.entries(items).map(([id,n])=>[id,FOOD_DAYS[id]?(survivors[id]||[]).reduce((sum,l)=>sum+l.n,0):n]));
   if(op.haulRemaining)op.haulRemaining={...op.returnItems};
   op.foodInput={};op.foodOutput=survivors;op.phase='return';op.status='Returning usable remains after food spoilage';
   // An empty basket needs no return trip. Keeping this job open used to
   // reserve an entire kitchen for days after its last ingredient spoiled.
   // Already-produced goods still need their carrier to finish the
   // return and report a lost catch or any other failed delivery.
   if(!output&&!Object.values(op.returnItems).some(n=>n>0)){
    op.done=true;op.status='All perishable stock in this batch spoiled';
    for(const r of s.people||[])if(op.id!=null&&r.operation===op.id){
     r.operation=null;r.cargo=false;r.target=null;r.walk=[];r.action='idle';
    }
   }
  }
 }
 for(const trip of [...activeTrips(s),s.delivery].filter(Boolean)){
 if(trip&&!trip.project&&!trip.shipments&&!trip.saleOnly&&FOOD_DAYS[trip.material]){
  if(!trip.foodLots&&!trip.foodSpoiled&&materials[trip.material])trip.foodLots=freshLots(s,trip.material,materials[trip.material].quantity);
  if(trip.foodLots){const result=expire(s,trip.material,trip.foodLots);if(result.lost){trip.foodLots=result.good;trip.foodSpoiled=true;}}
 }
 }
}
export function validFoodStorage(s,recipes={},materials={}){
 const f=s.foodStorage;if(f===undefined)return true;
 if(f?.wasteRemainderKg!==undefined&&(!Number.isFinite(f.wasteRemainderKg)||f.wasteRemainderKg<0||f.wasteRemainderKg>=1))return false;
 if(!f||f.version!==1||!f.lots||!f.spoiled)return false;
 const valid=lots=>Array.isArray(lots)&&lots.length<=100000&&lots.every(l=>l&&validGroups(l.groups)&&validOrigin(l.origin)&&Number.isFinite(l.n)&&l.n>0&&Number.isFinite(l.expires)&&l.expires>=0&&(l.preserved===undefined||typeof l.preserved==='boolean')&&(l.chilled===undefined||typeof l.chilled==='boolean')&&(l.site===undefined||Number.isSafeInteger(l.site)&&l.site>0));
 if(Object.keys(f.lots).some(id=>!FOOD_DAYS[id])||Object.entries(f.spoiled).some(([id,n])=>!FOOD_DAYS[id]||!Number.isFinite(n)||n<0))return false;
 for(const id of FOOD_IDS)if(!valid(f.lots[id])||Math.abs(f.lots[id].reduce((n,l)=>n+l.n,0)-(s.materials[id]||0))>1e-6)return false;
 for(const r of s.people||[]){
  const job=r.stockRun;
  if(job?.picked&&(!valid(job.lots)||(s.mode!=='sandbox'&&!!FOOD_DAYS[job.id]!==!!job.lots.length)))return false;
 }
 for(const o of s.trade?.orders||[])if(o.foodLots!==undefined&&(!FOOD_DAYS[o.material]||!valid(o.foodLots)||(['queued','loaded'].includes(o.status)&&Math.abs(o.foodLots.reduce((n,l)=>n+l.n,0)-o.quantity)>1e-6)||o.foodLots.reduce((n,l)=>n+l.n,0)>o.quantity+1e-6))return false;
 for(const op of s.operations||[])for(const field of ['foodInput','foodOutput'])if(op[field]!==undefined&&(!op[field]||Object.entries(op[field]).some(([id,lots])=>!FOOD_DAYS[id]||!valid(lots))))return false;
 for(const op of s.operations||[]) {
  const recipe=recipes[op.recipe];
  if(op.returnItems&&(!recipe||Object.entries(op.returnItems).some(([id,n])=>!Number.isFinite(n)||n<0||n>Math.max(recipe.input[id]||0,recipe.output[id]||0))))return false;
  if(recipe&&!op.done)for(const [field,expected]of [['foodInput',recipe.input],['foodOutput',op.haulRemaining||op.returnItems||op.harvestOutput||recipe.output]]){
   if(op[field])for(const [id,lots]of Object.entries(op[field]))if(lots.reduce((n,l)=>n+l.n,0)>(expected[id]||0)+1e-6)return false;
  }
 }
 return [...activeTrips(s),s.delivery].filter(Boolean).every(t=>!t.foodLots||(valid(t.foodLots)&&(!materials[t.material]||t.foodLots.reduce((n,l)=>n+l.n,0)<=(t.quantity??materials[t.material].quantity)+1e-6)));
}
export function foodStorageText(s){
 if(s.mode==='sandbox')return 'Food spoilage is disabled in sandbox.';
 const f=ensureFoodStorage(s),next=Object.values(f.lots).flat().reduce((n,l)=>Math.min(n,l.expires),Infinity),lost=Object.values(f.spoiled).reduce((n,q)=>n+q,0);
 const preserved=(f.lots.meals||[]).filter(l=>l.preserved).reduce((n,l)=>n+l.n,0);
 return `Residents use oldest food first. One camp serving: 1 meal, 1 kg ingredients, 4 cooked eggs or 2 L milk (simplified food portions). Crops keep from 3 days (greens, corn, cassava) to 30 (pumpkin); cook them into meals at a kitchen or camp kitchen. Ingredients: 3 days; fish, shellfish, fresh meals and milk: 1; eggs: 15; fresh cheese: 3; dried provisions and cassava farinha: 90. A powered fridge makes fresh food last four times as long. ${preserved} of the meals in stores are dried provisions. ${Number.isFinite(next)?`Next stored batch expires in ${Math.max(0,(next-s.time)*.45/60).toFixed(1)} game hours.`:'No perishable food in stores.'} ${lost} units spoiled into organic residues. Reserved and carried food also ages.`;
}

export function returnUnsoldFood(s,trip){
 for(const id of trip.exports||[]){const o=s.trade?.orders.find(o=>o.id===id);if(!o?.returnFood)continue;
  foodChange(s,o.material,o.foodLots.reduce((n,l)=>n+l.n,0),o.foodLots);o.foodLots=[];o.returnFood=false;
 }
}

// Split a batch without changing its age, preservation or refrigeration state.
export function takeFoodLots(lots,n){
 const taken=[];let left=n;
 for(const lot of lots){const quantity=Math.min(left,lot.n);if(quantity>0){taken.push({...lot,n:quantity});lot.n-=quantity;left-=quantity;}}
 for(let i=lots.length-1;i>=0;i--)if(lots[i].n<=1e-8)lots.splice(i,1);
 return taken;
}

// Whole-stock serving estimates keep saves and the physical ledger integral.
// Eggs are prepared as a simple camp meal; what a portion is worth to a body is in diet.js.
export const FOOD_SERVINGS={meals:1,food:1,eggs:4,milk:2};
// Local transfers still belong to the village. Only food on a shelf or
// at receiving is immediately available to someone looking for a meal.
export function foodReserve(s){
 // A partly carried serving (e.g. two eggs out of four) still counts
 // towards the reserve, even though it cannot yet be eaten.
 let quantities=s.materials;
 for(const r of s.people||[]){
  const job=r.stockRun;
  if(!job?.picked||!FOOD_SERVINGS[job.id])continue;
  if(quantities===s.materials)quantities={...s.materials};
  quantities[job.id]=(quantities[job.id]||0)+job.n;
 }
 return countPortions(quantities);
}
const servings=Object.entries(FOOD_SERVINGS);
export function countPortions(items){
 let portions=0;
 for(const [id,size] of servings)portions+=Math.floor((items[id]||0)/size);
 return portions;
}
export function foodPortions(s){return countPortions(s.materials);}
export function nextMeal(s){
 const storage=ensureFoodStorage(s);
 return Object.entries(FOOD_SERVINGS).filter(([id,size])=>(s.materials[id]||0)>=size)
 .sort(([a],[b])=>(storage.lots[a]?.[0]?.expires??Infinity)-(storage.lots[b]?.[0]?.expires??Infinity))
 .map(([id,quantity])=>({id,quantity}))[0]||null;
}
// Compare only complete servings at the actual pickup point. A near-expiry
// batch in another building must not change the order on this shelf.
export function shelfMeal(s,site,who){
 if(who&&s.mode!=='sandbox')return platesAt(s,site,who)[0];
 const lots=ensureFoodStorage(s).lots;
 let best;
 for(const [id,quantity] of servings){
  let n=0,expires=Infinity;
  for(const lot of lots[id]){
   if((lot.site||0)!==site)continue;
   n+=lot.n;
   expires=Math.min(expires,lot.expires);
   if(n>=quantity){
    if(!best||expires<best.expires)best={id,quantity,expires};
    break;
   }
  }
 }
 return best;
}
// Hours to spare before a batch spoils, if everyone keeps eating the oldest food first until then.
const HOURS=day/24;
function spareHours(s){
 const lots=ensureFoodStorage(s).lots,all=[],spare=new Map(),perHour=Math.max(1,platesADay(s))/24;
 for(const [id,size] of servings)for(const lot of lots[id])all.push([lot,lot.n/size]);
 all.sort((a,b)=>a[0].expires-b[0].expires);
 let before=0;
 for(const [lot,portions] of all){before+=portions;spare.set(lot,(lot.expires-s.time)/HOURS-before/perHour);}
 return spare;
}
// What someone sees on one shelf, best first. Food the village can hardly finish in time goes ahead
// of a favourite; otherwise people take what they have not had lately. `score` runs from 0 to about 3.
const TIGHT=36;
export function platesAt(s,site,who){
 const lots=ensureFoodStorage(s).lots,spare=spareHours(s),plates=[];
 for(const [id,quantity] of servings){
  const here=lots[id].filter(l=>(l.site||0)===site);
  if(here.reduce((n,l)=>n+l.n,0)<quantity)continue;
  for(const lot of here)plates.push({id,quantity,expires:lot.expires,lot,
   score:appetite(who,plateOf(id,[lot]))+2*Math.min(1,Math.max(0,1-spare.get(lot)/TIGHT))});
 }
 return plates.sort((a,b)=>b.score-a.score||a.expires-b.expires);
}
const servedAnywhere=s=>[...new Set(servings.flatMap(([id])=>s.foodStorage.lots[id].map(lot=>lot.site||0)))].some(site=>shelfMeal(s,site));
export function eatMeal(s,shelf,dockOnly=false,resident=true){
 const site=shelf?.id??(dockOnly?0:undefined);
 let meal;
 if(site===undefined)meal=nextMeal(s);
 else if(s.mode!=='sandbox')meal=shelfMeal(s,site,resident?.needs?resident:undefined);
 else if(!shelf)meal=nextMeal(s);
 else {
  const choice=servings.find(([id,n])=>shelf.stores?.[id]>=n && s.materials[id]>=n);
  if(choice)meal={id:choice[0],quantity:choice[1]};
 }
 // Two eggs in the crates and two in the pantry are still a meal. With no whole
 // serving in any one place, gather the parts instead of going hungry beside them.
 if(!meal&&s.mode!=='sandbox'&&!servedAnywhere(s))meal=nextMeal(s);
 if(!meal)return false;
 const eaten=foodChange(s,meal.id,-meal.quantity,undefined,resident==='donation'?'donation':resident?'resident meal':'guest meal',{preferred:site,chosen:meal.lot});
 const plate=s.mode==='sandbox'?true:plateOf(meal.id,eaten);
 sharedPortion(s,resident,meal,eaten);
 if(plate!==true)noteMeal(s,resident,plate);
 if(resident&&resident!=='donation'&&s.mode!=='sandbox'){
  const row=s.diet??={};
  for(const lot of eaten)for(const [source,share] of Object.entries(lot.origin||{unknown:1}))
   row[source]=(row[source]||0)+share*lot.n/meal.quantity;
 }
 addOrganicWaste(s,meal.id==='eggs'?.024:meal.id==='milk'?0:.2);
 return plate;
}

/** A meal for a resident of any age. What a child leaves is kept for their next meal. */
export function servePlate(s,shelf,dockOnly,r){
 const share=plateShare(s,r);
 if(share===1||s.mode==='sandbox')return eatMeal(s,shelf,dockOnly,r);
 if(r.leftover?.part>=share){
  const {part,plate}=r.leftover;
  if(part-share>.01)r.leftover.part=part-share;else delete r.leftover;
  if(plate!==true)noteMeal(s,r,plate);
  return plate;
 }
 const plate=eatMeal(s,shelf,dockOnly,r);
 if(plate)r.leftover={part:(r.leftover?.part||0)+1-share,plate};
 return plate;
}

const sources=['grown','bought','gathered','animal','starting','unknown'];
function validOrigin(o){
 return o===undefined||!!o&&typeof o==='object'&&Object.keys(o).every(k=>sources.includes(k)&&Number.isFinite(o[k])&&o[k]>=0)&&Math.abs(Object.values(o).reduce((a,b)=>a+b,0)-1)<1e-6;
}
// Allocate cooked servings by the edible input mass actually withdrawn.
export function batchOrigin(op){
 if(['eggs','milk','honey'].includes(op.recipe))return {animal:1};
 const shares={};let total=0;
 for(const [id,lots] of Object.entries(op.foodInput||{}))for(const lot of lots){
  const mass=materialMass({[id]:lot.n});
  for(const [key,fraction] of Object.entries(lot.origin||{unknown:1}))
   shares[key]=(shares[key]||0)+mass*fraction;
  total+=mass;
 }
 if(!total)return op.farm||['fruit','bananas','quintal_harvest','coffee','greenhouse','baby_greens','vegetables'].includes(op.recipe)?{grown:1}:
  ['gather-wild-fruit','gather-wild-shellfish','tide_net','line_fish'].includes(op.recipe)?{gathered:1}:undefined;
 if(shares.unknown===total)return undefined;
 return Object.fromEntries(Object.entries(shares).map(([k,v])=>[k,v/total]));
}
