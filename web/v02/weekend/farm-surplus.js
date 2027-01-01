import {platesADay} from './family.js';
import {foodSurplus,productionStock} from './food-planning.js';
import {FOOD_DAYS,FOOD_SERVINGS,foodPortions} from './food-storage.js';
import {foodPolicy,freshTarget as freshDaysAt,KITCHEN_KINDS} from './food-policy.js';
import {WORKING_BATCHES} from './autonomous-work.js';
import {seedId} from './crops.js';
import {sitesWhere} from './wild-land.js';
import {DAY} from './weather.js';

// The kinds of working site farmSurplus asks about below.
const usesCrops=def=>KITCHEN_KINDS.includes(def?.kind)||def?.kind==='seed-house';

// Seed saving starts only with a cooking batch still on the shelf after
// taking the seed crop. Queued work already owns its ingredients.
function seedStock(s,id,recipe,recipes,stock,keep) {
  if(!recipe)return keep;
  const packets=recipe.output[seedId(id)], kg=recipe.input[id];
  const missing=WORKING_BATCHES*packets-productionStock(s,recipe,recipes);
  const base=Math.max(4,keep);
  const batches=Math.min(Math.ceil(missing/packets),Math.floor((stock-base)/kg));
  return batches>0 ? base+batches*kg : keep;
}

// Estimate what the village can spare before reserving actual goods for a car.
// Ready-to-eat food gets its own forecast first. A hypothetical future meal
// must never displace a real one and trigger a replacement grocery order.
export function farmSurplus(s,projects,recipes) {
  if(s.stage!=='playing'||s.mode==='sandbox'||!foodPolicy(s).automatic)return {};
  const excess=foodSurplus(s), sell={}, crops=[];
  const expires=id=>s.foodStorage.lots[id][0].expires;
  let edible=foodPortions(s);
  // Milk and eggs can only be eaten in complete portions. Give new
  // production time to finish a portion, then offer the odd units while
  // they can still share a journey with other produce.
  for(const id of ['milk','eggs']){
    const loose=s.materials[id]%FOOD_SERVINGS[id];
    if(loose && expires(id)<=s.time+DAY/2)excess[id]=Math.max(loose,excess[id]||0);
  }
  for(const [id,n] of Object.entries(excess)) {
    const serving=FOOD_SERVINGS[id];
    if(!serving){crops.push(id);continue;}
    // Protect whole servings and allow a round of uncertainty in appetite.
    const stock=s.materials[id];
    const available=stock-Math.ceil((stock-n)/serving)*serving;
    if(available<=0)continue;
    if(available<s.people.length*serving){
      if((id!=='milk'&&id!=='eggs')||expires(id)>s.time+DAY/2||edible-Math.floor(available/serving)<platesADay(s))continue;
    }
    sell[id]=available;
    edible-=Math.floor(available/serving);
  }
  if(!crops.length)return sell;

  const sites=new Set();
  let freshDays=0;
  for(const p of sitesWhere(s,projects,usesCrops)){
    const def=projects[p.key];
    if(p.work>=def.work&&!p.removal&&!p.repeat&&s.infrastructure?.nodes[p.id]?.enabled!==false)
    {
      sites.add(def.kind);
      if(KITCHEN_KINDS.includes(def.kind))freshDays=Math.max(freshDays,freshDaysAt(s,p));
    }
  }
  const daily=platesADay(s), policy=foodPolicy(s);
  const freshTarget=Math.ceil(daily*freshDays), dryTarget=Math.ceil(daily*policy.provisionDays);
  const cooking={}, preserved={},mixed={};
  // Protect one feasible mixed batch when the kitchen is below target.
  for(const r of Object.values(recipes)){
    if(!r.requested||!r.output.meals||!sites.has(r.kind)||!KITCHEN_KINDS.includes(r.kind))continue;
    if(productionStock(s,r,recipes)+r.output.meals>freshTarget)continue;
    if(Object.entries(r.input).every(([id,n])=>(s.materials[id]||0)>=n))
      for(const [id,n] of Object.entries(r.input))mixed[id]=Math.max(mixed[id]||0,n);
  }
  if(KITCHEN_KINDS.some(kind=>sites.has(kind)))for(const r of Object.values(recipes)) {
    if(r.requested||!r.output.meals||!sites.has(r.kind)||!KITCHEN_KINDS.includes(r.kind))continue;
    const id=crops.find(key=>r.input[key]);
    if(!id)continue;
    const kg=r.input[id], portions=r.output.meals;
    if(r.preservedDays?.meals) {
      // Cassava can also become farinha, even with fresh cooking switched off.
      const room=dryTarget-productionStock(s,r,recipes);
      if(room>=portions)preserved[id]={kg,batches:Math.floor(room/portions)};
    } else if(portions<=freshTarget&&(!cooking[id]||!r.input.logs)) {
      cooking[id]={kg,portions,recipe:r,size:kg/portions,keepDays:Math.min(FOOD_DAYS.meals,freshDays)};
    }
  }
  const forecast=Object.keys(cooking).length ? foodSurplus(s,cooking) : excess;
  let logs=s.materials.logs||0, fresh;
  for(const id of crops.sort((a,b)=>expires(a)-expires(b))) {
    const stock=s.materials[id], soon=expires(id)<=s.time+DAY;
    const cook=cooking[id], save=sites.has('seed-house')&&recipes['save_'+id];
    let keep=0;
    if(cook) {
      const {kg,portions,recipe}=cook;
      // Round up the forecast to whole recipes. In the last day, only
      // count batches that could fit under the kitchen's fresh meal target.
      let batches=Math.min(Math.floor(stock/kg),Math.ceil((stock-(forecast[id]||0))/kg));
      const last=s.foodStorage.lots[id].at(-1).expires;
      if(last<=s.time+DAY) {
        fresh??=productionStock(s,recipe,recipes);
        const room=freshTarget-fresh+daily*(last-s.time)/DAY;
        batches=Math.min(batches,Math.max(0,Math.floor(room/portions)));
        if(recipe.input.logs) {
          batches=Math.min(batches,Math.floor(logs/recipe.input.logs));
          logs-=batches*recipe.input.logs;
        }
        fresh+=batches*portions;
      }
      keep=batches*kg;
    }
    keep=Math.max(keep,mixed[id]||0);
    const dry=preserved[id];
    if(dry)keep+=Math.min(dry.batches,Math.floor((stock-keep)/dry.kg))*dry.kg;
    const spare=stock-seedStock(s,id,save,recipes,stock,keep);
    // Let the other beds complete a batch. Offer the last few kilos while
    // there is still time for a trip, even if less than a round of meals.
    if(spare<=0)continue;
    if(!soon&&spare<s.people.length) {
      if(cook||dry||save)continue;
      if(s.operations?.some(o=>!o.done&&o.farm?.action==='harvest'&&o.farm.crop===id))continue;
    }
    sell[id]=spare;
  }
  return sell;
}
