import {platesADay} from './family.js';
import {dining} from './meal-evidence.js';
import {DIET,DIET_GROUPS,HELPING,dietGroup,dietOf,plateOf} from './diet.js';
import {sitesWhere} from './wild-land.js';
import {poweredCooler} from './food-preservation.js';
import {foodPortions,ensureFoodStorage,FOOD_SERVINGS,FOOD_DAYS} from './food-storage.js';
import {DAY} from './weather.js';
import {productionStock} from './food-planning.js';

export function foodPolicy(s){return s.foodPolicy??={version:1,automatic:true,freshDays:1,provisionDays:2,coolingPriority:'expiry'};}
export function validFoodPolicy(s){
 const p=s.foodPolicy;
 return p===undefined||!!(p&&p.version===1&&typeof p.automatic==='boolean'&&['freshDays','provisionDays'].every(k=>Number.isFinite(p[k])&&p[k]>=0&&p[k]<=7)&&['expiry','meals','ingredients'].includes(p.coolingPriority));
}
// Scraps go to the outdoor heap. The inputs of earlier jobs have already
// left the shelves, whereas the candidate recipe has yet to reserve its batch.
export function shelfUnits(items){
 let units=0;
 for(const [id,n] of Object.entries(items))if(id!=='scraps')units+=n;
 return units;
}
export function pendingUnits(s,recipes){
 let units=0;
 for(const o of s.operations||[]){
  if(o.done||o.water)continue;
  units+=shelfUnits(o.haulRemaining||o.returnItems||o.harvestOutput||(!o.farm&&recipes[o.recipe]?.output)||{});
 }
 return units;
}
// A camp kitchen plans like a kitchen, from its own shorter list of recipes.
export const KITCHEN_KINDS=['kitchen','camp-kitchen'];
// The catalog is fixed after startup. Cache its groups, never the changing
// shelf order, available ingredients or decisions for a particular village.
const mealGroups=new WeakMap();
function mealRecipes(recipes,kind){
 let groups=mealGroups.get(recipes);
 if(!groups){
  groups=new Map();
  for(const entry of Object.entries(recipes)){
   const recipe=entry[1];
   if(!KITCHEN_KINDS.includes(recipe.kind)||!recipe.output.meals)continue;
   if(!groups.has(recipe.kind))groups.set(recipe.kind,{fresh:[],preserved:[]});
   groups.get(recipe.kind)[recipe.preservedDays?.meals?'preserved':'fresh'].push(entry);
  }
  mealGroups.set(recipes,groups);
 }
 return groups.get(kind);
}
// Cooked food is good for a day on the table. Without a working fridge, cook for
// the next couple of sittings so the last portions are eaten in time.
export const SITTINGS=.6;
export function freshTarget(s,kitchen){
 const days=foodPolicy(s).freshDays,node=s.infrastructure?.nodes[kitchen?.id];
 return node&&poweredCooler(node)?days:Math.min(days,SITTINGS);
}
// Cooks look at what is already on the table or in the pot, and at what people have been missing.
// 0 when a crop would bring nothing new, up to about 2 when nobody has had its like for days.
function cookingWish(s,recipes){
 const ready={},eaten={};
 let portions=0;
 const add=(id,lots)=>{for(const lot of lots){portions+=lot.n;for(const [k,v] of Object.entries(plateOf(id,[lot])))ready[dietGroup(k)]=(ready[dietGroup(k)]||0)+v*lot.n;}};
 add('meals',ensureFoodStorage(s).lots.meals.filter(l=>!l.preserved));
 for(const o of s.operations||[]){
  const recipe=recipes[o.recipe];
  if(o.done||o.water||!KITCHEN_KINDS.includes(recipe?.kind)||!recipe.output.meals)continue;
  const inputs=Object.entries(recipe.input).filter(([id])=>FOOD_DAYS[id]),total=inputs.reduce((n,[,q])=>n+q,0);
  for(const [id,q] of inputs)add(id,[{n:recipe.output.meals*q/total}]);
 }
 for(const group of DIET_GROUPS){
  const known=s.people.map(dietOf).filter(d=>d.known);
  eaten[group]=known.length?known.reduce((n,d)=>n+d.days[group],0)/known.length/7:.5;
 }
 return recipe=>{
  const inputs=Object.keys(recipe.input).filter(id=>FOOD_DAYS[id]);
  if(!inputs.length)return 0;
  const plate=inputs.length===1&&inputs[0]==='food'?null:plateOf(inputs[0],[{n:1}]);
  // Mixed groceries hold a little of everything.
  if(!plate)return 1;
  return Object.keys(plate).map(dietGroup).filter(g=>DIET[g]).reduce((n,g)=>n+(1-eaten[g])+((ready[g]||0)>=Math.max(HELPING,portions/2)?0:1),0);
 };
}
export function kitchenPlan(s,p,recipes,api,kind='kitchen'){
 const policy=foodPolicy(s);
 if(s.mode==='sandbox')return {reason:'Food automation is inactive in sandbox.'};
 if(!policy.automatic)return {reason:'Automatic food management is off.'};
 if(s.infrastructure?.nodes[p.id]?.enabled===false)return {reason:'Kitchen is switched off.'};
 if(p.replenish)return {reason:'Following the building stock target.'};
 if(p.repeat)return {reason:'Following the manual repeating recipe.'};
 if(s.operations?.some(o=>!o.done&&o.site===p.id&&!o.water))return {reason:'Kitchen has a job in progress.'};
 const storage=ensureFoodStorage(s),daily=platesADay(s),groups=mealRecipes(recipes,kind);
 let space;
 let reason='Fresh meals and provisions meet their targets.';
 for(const preserved of [false,true]){
  const target=Math.ceil(daily*(preserved?policy.provisionDays:freshTarget(s,p)));
  const group=preserved?groups?.preserved:groups?.fresh;
  if(!group?.length)continue;
  // All recipes in this group draw from the same fresh or preserved target.
  const stocked=productionStock(s,group[0][1],recipes);
  if(stocked>=target)continue;
  const expiry=r=>Math.min(...Object.keys(r.input).map(id=>storage.lots[id]?.[0]?.expires??Infinity));
  // Keep greens for the more efficient fresh recipe while other provisions
  // are available. Dry only a surplus, after checking fresh meals first.
  // Food in its last day is cooked first; otherwise the pot changes with what people have missed.
  const wish=cookingWish(s,recipes),liking=new Map(group.map(e=>[e,expiry(e[1])-s.time<DAY?9:Math.round(wish(e[1])*2)]));
  const candidates=group.slice().sort((a,b)=>Number(!!a[1].requested)-Number(!!b[1].requested)||Number(a[0]==='preserve_greens')-Number(b[0]==='preserve_greens')||
    liking.get(b)-liking.get(a)||expiry(a[1])-expiry(b[1])||a[0].localeCompare(b[0]));
  for(const [id,r]of candidates){
   if(stocked+r.output.meals>target){reason='Waiting for room within the meal target for a whole batch.';continue;}
   const blocked=api.blocker(s,p.id,id);if(blocked){reason=blocked;continue;}
   const edibleAfter=Object.entries(FOOD_SERVINGS).reduce((n,[key,size])=>n+Math.floor(Math.max(0,(s.materials[key]||0)-(r.input[key]||0))/size),0);
   const usesEdibleStock=Object.keys(r.input).some(key=>FOOD_SERVINGS[key]);
   if(usesEdibleStock&&edibleAfter<daily){reason='Keeping one day of edible food available before starting another batch.';continue;}
   if(Object.entries(r.input).some(([key,n])=>{let left=n;for(const lot of storage.lots[key]||[]){const used=Math.min(left,lot.n);if(used>0&&lot.expires<=s.time+r.work)return true;left-=used;}return false;})){
    reason='Ingredients expire too soon to finish this batch.';continue;
   }
   space??=api.capacity(s)-api.stored(s)-pendingUnits(s,recipes);
   if(shelfUnits(r.output)-shelfUnits(r.input)>space){reason='Make storage space for the finished batch.';continue;}
   return {recipe:id,reason:`Next: ${r.name}`};
  }
 }
 return {reason};
}
const isKitchen=def=>KITCHEN_KINDS.includes(def?.kind);
export function manageKitchens(s,defs,recipes,api){
 if(s.mode==='sandbox'||!foodPolicy(s).automatic)return;
 for(const p of sitesWhere(s,defs,isKitchen)){
  if(!isKitchen(defs[p.key])||p.work<defs[p.key].work||p.removal)continue;
  const plan=kitchenPlan(s,p,recipes,api,defs[p.key].kind);
  if(plan.recipe)p.productionStatus=api.queue(s,p.id,plan.recipe);
  // Record one concrete obstacle at an empty pantry. This runs in the
  // planner only, so a UI preview cannot write a cause into the diary.
  else if(!s.dining?.kitchen&&foodPortions(s)===0){
   const current=s.operations?.find(o=>!o.done&&o.site===p.id&&!o.water);
   const recipe=recipes[current?.recipe];
   const message=recipe?[recipe.name,current.status||'In progress'].join(' · '):plan.reason;
   if(message)dining(s).kitchen=message.slice(0,240);
  }
 }
}
