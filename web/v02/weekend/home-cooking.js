// Meals the village can still cook from crops already in its stores, and the raw wood its
// stoves need to cook them. The grocery planner counts the first; without it residents bought
// ingredients while a fresh harvest was sold or spoiled beside an idle stove.
import {platesADay} from './family.js';
import {foodPolicy,freshTarget,KITCHEN_KINDS} from './food-policy.js';
import {ensureFoodStorage,foodReserve,FOOD_DAYS} from './food-storage.js';
import {CROPS} from './crops.js';
import {daysToHarvest,harvestYield} from './cultivation.js';
import {tendedProjects} from './wild-land.js';
import {DAY} from './weather.js';

// Cooks fit their batches around meals, sleep and other jobs. This is a cautious planning figure
// for one stove, well under its limit, so groceries are never cancelled on an impossible promise.
export const MEALS_PER_STOVE_DAY=24;
// Shop as usual below a meal each. A plan to cook must not leave anyone waiting for supper.
// Cooks keep about two sittings ready (SITTINGS in food-policy.js), so asking for more than that here
// bought groceries on most days of a harvest, and half of them were resold or spoiled.
const MEALS_IN_HAND=1;
// Wood for this many days of cooking is enough to keep beside a stove.
const FUEL_DAYS=3;
export const FUEL='logs';

const working=(s,p,def)=>p.work>=def.work&&!p.removal&&!p.repeat&&!p.replenish&&s.infrastructure?.nodes[p.id]?.enabled!==false;
export function kitchens(s,projects){
 if(s.mode==='sandbox'||s.stage!=='playing'||!foodPolicy(s).automatic)return [];
 return tendedProjects(s,projects).filter(p=>KITCHEN_KINDS.includes(projects[p.key].kind)&&working(s,p,projects[p.key]));
}
// The plain one-crop recipe for each crop, at a kitchen when there is one: it burns no wood.
function cropRecipes(recipes,stove){
 const found={};
 for(const id of Object.keys(CROPS)){
  const recipe=recipes[(stove?'camp_cook_':'cook_')+id];
  if(recipe)found[id]=recipe;
 }
 return found;
}

// Shaped like an order on its way, for pantryForecast. `planned` marks it as cooking, not a trip.
// `ripe` also counts beds standing ripe, which residents pick as the kitchen needs them.
export function homeMeals(s,projects,recipes,ripe=false){
 const sites=kitchens(s,projects);
 if(!sites.length||foodReserve(s)<s.people.length*MEALS_IN_HAND)return [];
 const stove=!sites.some(p=>projects[p.key].kind==='kitchen');
 const known=cropRecipes(recipes,stove),storage=ensureFoodStorage(s);
 const fresh=Math.min(FOOD_DAYS.meals,Math.max(...sites.map(p=>freshTarget(s,p))))*DAY;
 let fuel=stove?s.materials[FUEL]||0:Infinity, room=sites.length*MEALS_PER_STOVE_DAY;
 const batches=[];
 for(const [id,recipe] of Object.entries(known)){
  const kg=recipe.input[id];
  let held=0;
  for(const lot of [...storage.lots[id]||[],...ripe?standing(s,projects,id):[]]){
   held+=lot.n;
   // A batch keeps the expiry of the lot that completes it, less the time to cook it.
   for(;held>=kg;held-=kg)if(lot.expires>s.time+recipe.work)
    batches.push({n:recipe.output.meals,expires:lot.expires+fresh,logs:recipe.input[FUEL]||0});
  }
 }
 const foodLots=[];
 for(const {n,expires,logs} of batches.sort((a,b)=>a.expires-b.expires)){
  if(logs>fuel||n>room)break;
  fuel-=logs;room-=n;
  foodLots.push({n,expires});
 }
 return foodLots.length?[{material:'meals',foodLots,planned:true}]:[];
}

// Ripe beds of one crop as lots. A picked bed keeps for the crop's shelf life, so it is counted from now.
function standing(s,projects,crop){
 const lots=[];
 for(const p of tendedProjects(s,projects)){
  if(p.removal||s.infrastructure?.nodes[p.id]?.enabled===false)continue;
  for(const b of p.cultivation?.beds||[])if(b.stage==='harvestable'&&b.crop===crop){
   const n=harvestYield(b,s.time);
   if(n>0)lots.push({n,expires:s.time+CROPS[crop].shelf*DAY});
  }
 }
 return lots;
}

// Raw wood to have ready: one batch per 4 kg of crops in stores or ripe in a bed, up to a few days'
// cooking. Nothing while there is nothing to cook, so an idle stove never sends anyone for wood.
export function fuelTarget(s,projects,recipes){
 const sites=kitchens(s,projects);
 if(!sites.length||sites.some(p=>projects[p.key].kind==='kitchen'))return 0;
 const known=cropRecipes(recipes,true),logs=n=>Math.ceil(n-1e-9);
 let batches=0;
 for(const [id,recipe] of Object.entries(known))batches+=(s.materials[id]||0)/recipe.input[id];
 for(const p of tendedProjects(s,projects))for(const b of p.cultivation?.beds||[])
  if(b.stage==='harvestable'||b.stage==='growing'&&b.growth>.9)batches+=b.w*b.d*CROPS[b.crop].yieldKg*.5/4;
 const days=Math.ceil(platesADay(s)*FUEL_DAYS/4);
 return batches<1&&!s.operations?.some(o=>!o.done&&recipes[o.recipe]?.kind==='camp-kitchen')?0:Math.min(days,logs(batches));
}
const pendingLogs=(s,recipes)=>(s.operations||[]).reduce((n,o)=>n+(o.done||o.water||o.farm?0:
 (o.haulRemaining||o.returnItems||o.harvestOutput||recipes[o.recipe]?.output||{})[FUEL]||0),0);

// Gather fallen branches first, then buy. `api` is {count, carried, incoming, walk, blocker, queue, buy}.
// Returns what happened, for the log: 'gather', 'buy' or ''.
export function stockFuel(s,projects,recipes,api){
 const target=fuelTarget(s,projects,recipes);
 if(!target)return '';
 let have=api.count(s,FUEL)+api.carried(s,FUEL)+pendingLogs(s,recipes)+api.incoming(s,FUEL);
 if(have>=target)return '';
 let result='';
 const patches=tendedProjects(s,projects).filter(p=>p.key==='fallen-wood'&&!api.blocker(s,p.id,'gather-fallen-wood'))
  .map(p=>[api.walk(s,p),p]).filter(([d])=>Number.isFinite(d)).sort((a,b)=>a[0]-b[0]||a[1].id-b[1].id);
 for(const [,p] of patches){
  if(have>=target)return result;
  if(api.queue(s,p.id,'gather-fallen-wood','Firewood for the camp stove'))continue;
  have+=recipes['gather-fallen-wood'].output[FUEL];result='gather';
 }
 // Branches on their way come free. Pay only when no patch is left, or the stove is already cold.
 if(have<target&&(have<=api.count(s,FUEL)||api.count(s,FUEL)<1)&&api.buy(s,FUEL))return 'buy';
 return result;
}

// Meals the kitchens could make from beds that ripen within `days`, soonest first: [{day, meals}].
export function harvestMeals(s,projects,recipes,days){
 const sites=kitchens(s,projects);
 if(!sites.length)return [];
 const known=cropRecipes(recipes,!sites.some(p=>projects[p.key].kind==='kitchen')),coming=[];
 for(const p of tendedProjects(s,projects))for(const b of p.cultivation?.beds||[]){
  const recipe=known[b.crop],growing=b.stage==='growing';
  if(!recipe||!growing&&b.stage!=='harvestable')continue;
  const ripe=growing?daysToHarvest(s,p,b):0;
  // Picking and cooking take about a day.
  if(ripe+1<days)coming.push({day:ripe+1,meals:Math.floor(harvestYield(b,s.time)/recipe.input[b.crop])*recipe.output.meals});
 }
 return coming.filter(c=>c.meals>0).sort((a,b)=>a.day-b.day);
}
