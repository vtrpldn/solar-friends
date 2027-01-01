import {platesADay} from './family.js';
import {productionStock} from './food-planning.js';
import {FOOD_SERVINGS,FOOD_DAYS,ensureFoodStorage} from './food-storage.js';
import {pendingUnits,shelfUnits} from './food-policy.js';
import {DRYING} from './solar-drying.js';
import {holdsSite} from './curing-stacks.js';
import {HOUR} from './weather.js';
import {isFishing} from './marine.js';
import {catchKeeps} from './fishing-plan.js';
import {tendedProjects} from './wild-land.js';

// Stock targets apply to repeatable batches, never to land management,
// livestock, installations or one-time equipment repairs.
const productionKinds=new Set(['supply-5','workshop','kitchen','camp-kitchen','solar-dryer',
  'compost','seedling-bench','seed-house','earthworks','press','adobe-yard','drying-rack',
  'bamboo-tank','weaving','carpentry','sorting','kiln','biodigester','fishing-pier']);
export const mainProduct=recipe=>Object.keys(recipe.output)[0];
export function acceptsTarget(site,defs,recipe){
  const def=defs[site.key];
  return !!def && site.work>=def.work && (productionKinds.has(def.kind)||recipe?.requested) &&
    recipe?.kind===def.kind && !recipe.installation && !recipe.equipmentRepair &&
    !!mainProduct(recipe) && mainProduct(recipe)!=='scraps';
}
export function validTarget(site,defs,recipes,policy=site.replenish){
  return !!policy && typeof policy.recipe==='string' && Object.hasOwn(recipes,policy.recipe) &&
    acceptsTarget(site,defs,recipes[policy.recipe]) && Number.isInteger(policy.target) &&
    policy.target>=1 && policy.target<=10000;
}

// Two sites sharing a target protect one village reserve. Fresh and
// preserved meals are separate pools even though they share a trade ID.
export function targetReserves(s,sites,recipes,pools){
  const levels={};
  let preserved=0;
  for(const p of sites){
    if(!p.replenish||p.removal||s.infrastructure?.nodes[p.id]?.enabled===false)continue;
    const {recipe,target}=p.replenish,batch=recipes[recipe],id=mainProduct(batch);
    if(id==='meals' && batch.preservedDays?.meals)preserved=Math.max(preserved,target);
    else levels[id]=Math.max(levels[id]||0,target);
  }
  if(pools)Object.assign(pools,{fresh:levels.meals||0,preserved});
  if(preserved)levels.meals=(levels.meals||0)+preserved;
  return levels;
}

export function targetPlan(s,site,recipes,api){
  const {recipe,target}=site.replenish;
  const batch=recipes[recipe];
  const stock=productionStock(s,batch,recipes);
  const wait=reason=>({stock,reason});
  if(site.removal)return wait('Paused during removal or relocation.');
  if(s.infrastructure?.nodes[site.id]?.enabled===false)return wait('Power switched off.');
  if(s.operations?.some(o=>o.site===site.id&&holdsSite(o)))return wait('Batch in progress.');
  if(stock>=target)return wait('Target met.');
  const blocked=api.blocker(s,site.id,recipe);
  if(blocked)return wait(blocked);
  if(isFishing(recipe)&&!catchKeeps(s,recipe))return wait('The stores hold as much fresh food as people can eat before it spoils.');
  if(Object.keys(batch.input).some(id=>FOOD_SERVINGS[id])){
    const left=Object.entries(FOOD_SERVINGS).reduce((n,[id,size])=>
      n+Math.floor(Math.max(0,(s.materials[id]||0)-(batch.input[id]||0))/size),0);
    if(left<platesADay(s))return wait('Keeping a day of food in reserve.');
  }
  // Dryer work counts loading and unloading only. Even at peak sun the
  // ingredients must also survive the full time on the trays.
  const finish=s.time+batch.work+(DRYING[recipe]?.sunHours||0)*HOUR;
  for(const [id,n] of Object.entries(batch.input)){
    if(!FOOD_DAYS[id])continue;
    let needed=n;
    for(const lot of ensureFoodStorage(s).lots[id]){
      if(needed<=0)break;
      if(lot.expires<=finish)return wait('Ingredients expire before this batch can finish.');
      needed-=lot.n;
    }
  }
  const growth=shelfUnits(batch.output)-shelfUnits(batch.input);
  if(growth>api.capacity(s)-api.stored(s)-pendingUnits(s,recipes))return wait('Waiting for storage space.');
  return {stock,recipe,load:Math.ceil((target-stock)/batch.output[mainProduct(batch)]),reason:'Next batch requested.'};
}
export function runTargets(s,defs,recipes,api){
  if(s.stage!=='playing'||s.mode==='sandbox')return;
  for(const site of tendedProjects(s,defs)){
    if(!site.replenish)continue;
    const plan=targetPlan(s,site,recipes,api);
    if(plan.recipe)api.queue(s,site.id,plan.recipe,undefined,plan.load);
  }
}
