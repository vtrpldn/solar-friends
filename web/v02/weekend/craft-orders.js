// Orders hold intent only. A batch goes through normal shelf reservations,
// hauling, tools and delivery when it actually gets a free bench.
import {carriedStock} from './stores.js';
export const PARTS={planks:'craft_planks',rope:'craft_rope',handles:'craft_handles',strips:'craft_strips'};
export const MAX_BATCHES=20;
export function validCraftOrders(s,recipes){
  if(s.craftOrders===undefined)return true;
  return Array.isArray(s.craftOrders) && s.craftOrders.length<=50 &&
    s.craftOrders.every(o=>o && typeof o.recipe==='string' && recipes[o.recipe]?.craft &&
      !recipes[o.recipe].equipmentRepair && Number.isSafeInteger(o.site) && o.site>0 &&
      typeof o.parts==='boolean' && Number.isInteger(o.left) && o.left>=1 &&
      Number.isInteger(o.total) && o.total>=o.left && o.total<=MAX_BATCHES);
}

// One level of raw stock → parts → finished goods. Never count another
// resident's delivery as spendable stock, or start a duplicate while it travels.
export function nextCraftBatch(s,order,recipes,api){
  const {site,recipe,parts}=order, def=recipes[recipe];
  const reason=api.blocker(s,site,recipe);
  if(!reason)return {site,recipe,reason:''};
  if(!parts || !reason.startsWith('Missing '))return {reason};
  for(const [id,n] of Object.entries(def.input)){
    if(api.count(s,id)>=n)continue;
    const key=PARTS[id];
    if(!key)return {reason};
    const incoming=api.count(s,id)+carriedStock(s,id)>=n || s.operations?.some(o=>!o.done && recipes[o.recipe]?.output[id]);
    if(incoming)return {reason:'Waiting for '+api.name(id)+' to reach storage.'};
    // Prefer the selected bench. Workshop orders can use any free workbench.
    const options=api.benches(s);
    const bench=options.find(p=>p.id===site)||options.find(p=>!api.blocker(s,p.id,key))||options[0];
    if(!bench)return {reason:'Build a timber workbench to prepare '+api.name(id)+'.'};
    const blocked=api.blocker(s,bench.id,key);
    return {site:bench.id,recipe:key,reason:blocked ? 'Preparing '+api.name(id)+' · '+blocked : ''};
  }
  return {reason};
}

export function dispatchCraftOrders(s,recipes,api){
  if(!s.craftOrders?.length || s.stage!=='playing')return;
  for(const order of s.craftOrders){
    const next=nextCraftBatch(s,order,recipes,api);
    if(next.reason || api.queue(s,next.site,next.recipe,order))continue;
    if(next.recipe===order.recipe)order.left--;
  }
  s.craftOrders=s.craftOrders.filter(o=>o.left>0);
}
