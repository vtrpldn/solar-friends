import {villageCraftNeeds} from './craft-needs.js';
import {stalledForTools,restoresTools} from './crafting.js';
import {carriedStock} from './stores.js';
import {tendedProjects} from './wild-land.js';
import {FOOD_SERVINGS} from './food-storage.js';
import {holdsSite} from './curing-stacks.js';
import {ITEMS} from './items.js';
import {protectedStock} from './economy-policies.js';
import {ANIMAL_CARE} from './asset-upkeep.js';
import {FUEL,fuelTarget} from './home-cooking.js';
import {herdOf} from './animal-care.js';

// Residents start building work themselves. They keep a working stock of what
// each completed building can make, and stop before shared storage fills.
export const WORKING_BATCHES = 2;
// With hands to spare and nothing else to make, residents build a deeper reserve, one job at a time.
export const SPARE_BATCHES = 4;
export const STORAGE_SHARE = .8;
// Farther sites cost more walking than work between meals; the player can still order them.
export const MAX_WALK = 60;
// Food plots, animals and kitchens follow the food and farm schedulers.
const SCHEDULED_ELSEWHERE = ['kitchen','camp-kitchen','wild-tree','orchard','quintal','grove','coffee','apiary','coop','goat_pasture','cultivation'];

const pendingOutput = (s,recipes,id) => (s.operations||[]).reduce((n,o) => n + (o.done || o.water || o.farm ? 0 :
  (o.haulRemaining||o.returnItems||o.harvestOutput||recipes[o.recipe]?.output||{})[id] || 0), 0);

function fodderDemand(s,defs,batches) {
  return tendedProjects(s,defs).reduce((n,p) => {
    const kind = defs[p.key]?.kind, care = ANIMAL_CARE[kind];
    if (!care || p.work < defs[p.key].work || (p.key === 'goat-pasture-empty' && !p.stocked)) return n;
    // Count only grass already growing, one kg per ration at most. A load
    // on its way from the stores has already claimed its share.
    let stored = care.fodder * herdOf(p) * batches;
    if (p.animalCare?.grazing) {
      const reserved = s.upkeep?.jobs.some(j=>j.target===p.id&&j.graze&&j.partsPaid&&!j.done) ? 1 : 0;
      stored -= Math.min(batches, Math.floor(p.animalCare.grassKg) - reserved);
    }
    return n + stored;
  }, 0);
}

// The catalog is shared by all sites. Group it once, after the startup
// additions, so a village with many roads need not scan recipes per tile.
const byCatalog=new WeakMap();
function recipesFor(recipes,kind){
  let groups=byCatalog.get(recipes);
  if(!groups){
    groups=new Map();
    for(const pair of Object.entries(recipes)){
      const key=pair[1].kind;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(pair);
    }
    byCatalog.set(recipes,groups);
  }
  return groups.get(kind);
}

// Lower is more urgent; null means residents have no reason to start it now.
export function workNeed(s,recipe,recipes,defs,count,batches=WORKING_BATCHES) {
  if(recipe.craft){
    if(s.autoCraft===false)return null;
    const key=Object.keys(recipes).find(k=>recipes[k]===recipe);
    return villageCraftNeeds(s,recipes,defs,count).needs.get(key)?.priority ?? null;
  }
  // Turning leftovers into something useful needs no order, once enough pile up.
  if (recipe.tidy)
    return Object.entries(recipe.input).every(([id,n])=>(count(s,id)||0)-2*n >= protectedStock(s,id,recipes)) ? 1 : null;
  if (recipe.requested || recipe.local || recipe.installation || recipe.bedAction) return null;
  const outputs = Object.keys(recipe.output);
  // Perishable food is harvested, cooked and bought against the food reserve instead.
  // Keep at least one cooking batch of each crop before saving seed.
  if (recipe.kind==='seed-house') {
    for (const [id,n] of Object.entries(recipe.input))
      if ((count(s,id)||0)-n < Math.max(4,protectedStock(s,id,recipes))) return null;
  } else if (!outputs.length || outputs.some(id => FOOD_SERVINGS[id])) return null;
  for (const [id,n] of Object.entries(recipe.input))
    if (FOOD_SERVINGS[id] && (count(s,id)||0) - n < protectedStock(s,id,recipes)) return null;
  const id = outputs[0];
  let target = ITEMS[id]?.durable ? 1 : recipe.output[id] * batches;
  if (id === 'fodder') {
    const demand = fodderDemand(s,defs,batches);
    if (!demand) return null;
    target = Math.max(target, demand);
  }
  const have = (count(s,id)||0) + carriedStock(s,id) + pendingOutput(s,recipes,id);
  return have < target ? have / target : null;
}

export function autonomousWorkPlan(s,p,recipes,defs,api,batches=WORKING_BATCHES) {
  const def = defs[p.key];
  const emergency=p.replenish && s.operations?.some(o=>!o.done && o.site===p.id && stalledForTools(s,o,recipes));
  if (p.replenish && !emergency) return {};
  if (s.mode === 'sandbox') return {reason:'Residents wait for work orders in sandbox.'};
  // Carrying the camp over from the cars comes first, and the camp can still move until a load lands.
  if (s.unpack && (!s.gear || s.gear.some((g,i)=>g.site&&!s.unpack.delivered.includes(i)))) return {reason:'Residents unpack the camp first.'};
  if (!def || p.removal || p.felled || p.cultivation || p.work < def.work || SCHEDULED_ELSEWHERE.includes(def.kind)) return {};
  if (s.infrastructure?.nodes[p.id]?.enabled === false) return {reason:'Switched off.'};
  let paused=false;
  for(const op of s.operations||[]){
    if(op.site!==p.id || !holdsSite(op))continue;
    if(!stalledForTools(s,op,recipes))return {reason:'A job is in progress.'};
    paused=true;
  }
  const options=recipesFor(recipes,def.kind);
  if(!options?.some(([,r])=>!r.installation))return {};
  const craft=options.some(([,r])=>r.craft) && villageCraftNeeds(s,recipes,defs,api.count);
  const candidates=[];
  for(const [id,r] of options){
    if(paused && !restoresTools(id))continue;
    const request=craft && craft.needs.get(id);
    const need=r.craft ? (s.autoCraft===false ? null : request?.priority) : workNeed(s,r,recipes,defs,api.count,batches);
    if(need!=null)candidates.push({id,r,need,why:request?.why});
  }
  candidates.sort((a,b)=>a.need-b.need || a.id.localeCompare(b.id));
  let reason = 'The village has a working stock of everything made here.';
  if (candidates.length && api.walk && api.walk(s,p) > MAX_WALK) return {reason:'Too far from the village stores for residents to start on their own. Order work here yourself.'};
  const queued = (s.operations||[]).reduce((n,o) => n + (o.done || o.water ? 0 :
    Object.values(o.haulRemaining||o.returnItems||o.harvestOutput||(o.farm?{}:recipes[o.recipe]?.output)||{}).reduce((a,b) => a+b, 0)), 0);
  for (const {id,r,why} of candidates) {
    if(craft && Object.entries(r.input).some(([k,n])=>api.count(s,k)>=n && !craft.spare(k,n))){
      reason=r.name+': materials held for another order or reserve.';
      continue;
    }
    if (r.input[FUEL] && api.count(s,FUEL)-r.input[FUEL] < fuelTarget(s,defs,recipes)) { reason = r.name+': raw wood is kept for the camp stove.'; continue; }
    const blocked = api.blocker(s,p.id,id);
    if (blocked) { reason = `${r.name}: ${blocked}`; continue; }
    const batch = Object.values(r.output).reduce((a,b) => a+b, 0) - Object.values(r.input).reduce((a,b) => a+b, 0);
    if (batch > 0 && api.stored(s) + queued + batch > api.capacity(s) * STORAGE_SHARE) { reason = `${r.name}: keeping storage room for food and deliveries.`; continue; }
    return {recipe:id,why,reason:why ? r.name+' · '+why : 'Next: '+r.name};
  }
  return {reason};
}

export function startAutonomousWork(s,recipes,defs,api) {
  if (s.stage !== 'playing' || s.mode === 'sandbox') return;
  const sites=tendedProjects(s,defs);
  for (const p of sites) {
    const plan = autonomousWorkPlan(s,p,recipes,defs,api);
    if (plan.recipe) api.queue(s,p.id,plan.recipe,plan.why);
  }
  // Nothing left to make and at least two residents at leisure: stock up further.
  if (s.operations?.some(o => !o.done && o.auto)) return;
  if (s.people.filter(r => r.action === 'relax' && !r.operation && r.energy >= 50).length < 2) return;
  for (const p of sites) {
    const plan = autonomousWorkPlan(s,p,recipes,defs,api,SPARE_BATCHES);
    if (plan.recipe && !api.queue(s,p.id,plan.recipe,plan.why)) return;
  }
}
