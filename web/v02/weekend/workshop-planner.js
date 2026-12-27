import {forecastBill,designBill} from './production-plan.js';
import {loadSize} from './batch-loads.js';
import {chainDays,holdsSite} from './curing-stacks.js';
import {seasonAt} from './biological-production.js';
import {protectedStock} from './economy-policies.js';
import {carriedStock} from './stores.js';
import {tendedProjects} from './wild-land.js';
import {fittingDemand} from './field-fittings.js';

// Works backwards from what the village asked for to the next batch each
// workshop can start. Four things ask: standing orders, stock targets, homes
// waiting for parts made here, and fields waiting for fittings. All of them share the
// workshops, so several buildings can be prepared at once. Nothing is stored
// except the demand itself; the steps are worked out again on every pass.

const pendingOf=(o,recipes)=>o.done||o.water||o.farm?{}:o.haulRemaining||o.returnItems||o.harvestOutput||recipes[o.recipe]?.output||{};
const volume=items=>Object.entries(items).reduce((n,[id,q])=>n+(id==='scraps'?0:q),0);
export const awaitingParts=(s,defs)=>tendedProjects(s,defs).filter(p=>p.localSupply&&!p.removal);

// What homes under preparation still need, most urgent first.
export function localDemand(s,defs){
  const bill={};
  const sites=awaitingParts(s,defs).sort((a,b)=>Number(!!b.prioritized)-Number(!!a.prioritized));
  for(const p of sites)for(const [id,n] of Object.entries(p.localSupply))bill[id]=(bill[id]||0)+n;
  return bill;
}
// Move finished parts from the shelves to the homes waiting for them. The
// stores never have to hold a whole house at once.
export function reserveLocalParts(s,defs,count,take,say){
  const sites=awaitingParts(s,defs).sort((a,b)=>Number(!!b.prioritized)-Number(!!a.prioritized));
  for(const p of sites){
    for(const [id,n] of Object.entries(p.localSupply)){
      const got=Math.min(n,Math.floor(count(s,id)||0));
      if(!got)continue;
      take(s,id,got,p);
      if(got===n)delete p.localSupply[id];
      else p.localSupply[id]-=got;
    }
    if(!Object.keys(p.localSupply).length){
      delete p.localSupply;
      say?.(s,p);
    }
  }
}
export function validLocalSupply(p){
  if(p.localSupply===undefined)return true;
  const parts=p.localSupply;
  return !!parts&&typeof parts==='object'&&!Array.isArray(parts)&&Object.keys(parts).length>0&&p.work===0&&p.delivered===0&&
    Object.entries(parts).every(([id,n])=>Number.isInteger(n)&&n>0&&n<=(p.billOfMaterials?.[id]||0)-(p.pendingMaterials?.[id]||0));
}
export function localProgress(p,names){
  const waiting=Object.entries(p.localSupply||{});
  if(!waiting.length)return '';
  const total=Object.values(p.billOfMaterials).reduce((a,b)=>a+b,0),left=waiting.reduce((n,[,q])=>n+q,0);
  const parts=waiting.sort((a,b)=>b[1]-a[1]).slice(0,3).map(([id,n])=>names(id,n));
  return Math.floor((1-left/total)*100)+'% of materials ready · Still to come: '+parts.join(', ')+
    (waiting.length>3?' and '+(waiting.length-3)+' more':'');
}

// Parts that would hold up a mixed build for longer than this are bought.
export const MIXED_DAYS=120,MIXED_HOURS=1000;
// Split a new blueprint's shortages between the workshops and the town.
// "Local only" makes everything here. "Make what we can" buys any part that no
// finished workshop can make from supplies already within reach.
export function splitSupply(s,plan,bill,defs,recipes,count,biology){
  const short={};
  for(const [id,n] of Object.entries(bill)){
    const missing=n-Math.floor(count(s,id)||0);
    if(missing>0)short[id]=missing;
  }
  if(plan.route==='local')return {make:short,buy:{}};
  if(plan.route!=='hybrid')return {make:{},buy:short};
  const make={},buy={};
  const agreed=Object.fromEntries(Object.entries(bill).map(([id,n])=>[id,n-(short[id]||0)]));
  // Homes already waiting have first call on the raw supplies.
  for(const [id,n] of Object.entries(localDemand(s,defs)))agreed[id]=(agreed[id]||0)+n;
  let last=forecastBill(s,agreed,defs,recipes);
  for(const [id,n] of Object.entries(short)){
    const attempt=forecastBill(s,{...agreed,[id]:(agreed[id]||0)+n},defs,recipes);
    const possible=Object.keys(attempt.steps).length>0&&
      Object.entries(attempt.missing).every(([k,q])=>q<=(last.missing[k]||0))&&
      Object.keys(attempt.steps).every(k=>attempt.sites.has(recipes[k].kind))&&
      (attempt.work-last.work)*.45/60<=MIXED_HOURS&&
      waitingDays(attempt.steps,s,defs,recipes,biology).longest<=MIXED_DAYS;
    if(possible){last=attempt;make[id]=n;agreed[id]=(agreed[id]||0)+n;}
    else buy[id]=n;
  }
  return {make,buy};
}

export function runWorkshops(s,defs,recipes,{count,queue,room}){
  const plan=s.industry;
  if(s.mode==='sandbox')return;
  const sites=tendedProjects(s,defs).filter(p=>!p.removal&&p.work>=defs[p.key].work&&s.infrastructure.nodes[p.id]?.enabled!==false);
  const targets=sites.filter(p=>p.replenish&&recipes[p.replenish.recipe]?.local);
  const homes=localDemand(s,defs),fittings=fittingDemand(s,sites,count);
  const active=plan?.active&&plan.key&&plan.route!=='buy';
  if(!active&&!Object.keys(plan?.orders||{}).length&&!targets.length&&!Object.keys(homes).length&&!Object.keys(fittings).length)return;
  const busy=new Set(),coming={};
  for(const o of s.operations||[]){
    if(o.done||o.water)continue;
    if(holdsSite(o))busy.add(o.site);
    const items=pendingOf(o,recipes);
    room-=volume(items);
    for(const [id,n] of Object.entries(items))coming[id]=(coming[id]||0)+n;
  }
  const free=kind=>sites.filter(p=>!p.replenish&&!busy.has(p.id)&&defs[p.key].kind===kind);
  const has=(r,n=1)=>Object.entries(r.input).every(([id,q])=>count(s,id)>=q*n);
  // Will another batch of this input turn up without the player's help?
  function arriving(id,steps,seen=new Set()){
    if(coming[id]>0||carriedStock(s,id)>0)return true;
    if(seen.has(id))return false;
    seen.add(id);
    return Object.keys(steps).some(key=>{
      const r=recipes[key];
      return r.output[id]&&sites.some(p=>defs[p.key].kind===r.kind)&&
        Object.entries(r.input).every(([item,q])=>count(s,item)>=q||arriving(item,steps,seen));
    });
  }
  // Start up to `wanted` batches across every free site of the right kind.
  function start(key,wanted,steps={}){
    const r=recipes[key],size=loadSize(key);
    let left=wanted;
    for(const p of free(r.kind)){
      if(left<=0)break;
      const goal=Math.min(size,left);
      let n=goal;
      for(const [id,q] of Object.entries(r.input))n=Math.min(n,Math.floor((count(s,id)||0)/q));
      if(r.input.formwork&&count(s,'formwork')>0)n=Math.max(n,Math.min(goal,...Object.entries(r.input)
        .filter(([id])=>id!=='formwork').map(([id,q])=>Math.floor((count(s,id)||0)/q))));
      const growth=volume(r.output)-volume(r.input);
      if(growth>0)n=Math.min(n,Math.floor(room/growth));
      if(n<1)break;
      // Three weeks on a yard is worth waiting a little for a fuller load.
      if(size>1&&n<goal&&Object.keys(r.input).some(id=>id!=='formwork'&&count(s,id)<r.input[id]*goal&&arriving(id,steps)))break;
      if(queue(s,p.id,key,n))continue;
      busy.add(p.id);
      left-=n;
      room-=growth*n;
      for(const [id,q] of Object.entries(r.output))coming[id]=(coming[id]||0)+q*n;
    }
    return wanted-left;
  }
  // Finish downstream steps first, which also frees shelf space.
  function chain(bill){
    const {steps}=forecastBill(s,bill,defs,recipes);
    for(const key of Object.keys(steps).reverse())start(key,steps[key],steps);
  }
  const inputs=(r,batches)=>Object.fromEntries(Object.entries(r.input).map(([id,q])=>[id,id==='formwork'?q:q*batches]));

  for(const [key,order] of Object.entries(plan?.orders||{})){
    const r=recipes[key],id=Object.keys(r.output)[0];
    if(order.mode==='season'&&order.season!==seasonAt(s.time))continue;
    let wanted=1;
    if(order.mode!=='once'){
      wanted=Math.ceil((order.target-(count(s,id)||0)-carriedStock(s,id)-(coming[id]||0))/r.output[id]);
      if(wanted<=0)continue;
    }
    if(order.mode==='surplus'){
      const spare=Object.entries(r.input).every(([k,n])=>count(s,k)-n>=Math.max(n,protectedStock(s,k,recipes)));
      if(spare)start(key,1);
      continue;
    }
    const parts=inputs(r,Math.min(wanted,loadSize(key)*Math.max(1,free(r.kind).length)));
    const {steps}=order.parts===false?{steps:{}}:forecastBill(s,parts,defs,recipes);
    const started=start(key,wanted,steps);
    if(started&&order.mode==='once')delete plan.orders[key];
    else if(order.parts!==false&&started<wanted)chain(parts);
  }
  for(const p of targets){
    const r=recipes[p.replenish.recipe];
    if(busy.has(p.id)||has(r)||(count(s,Object.keys(r.output)[0])||0)>=p.replenish.target)continue;
    chain(inputs(r,1));
  }
  if(Object.keys(homes).length)chain(homes);
  if(Object.keys(fittings).length)chain(fittings);
  if(active){
    const bill=designBill(defs[plan.key],plan.design);
    if(Object.entries(bill).every(([id,q])=>count(s,id)>=q))plan.active=false;
    else chain(bill);
  }
}

// Calendar estimate for the waits in a forecast, with the sites standing now.
export function waitingDays(steps,s,defs,recipes,biology){
  let longest=0;
  const rows=[];
  for(const [key,n] of Object.entries(steps)){
    const days=biology[key]?.days;
    const sites=tendedProjects(s,defs).filter(p=>!p.removal&&defs[p.key].kind===recipes[key].kind&&p.work>=defs[p.key].work).length;
    const loads=Math.ceil(n/loadSize(key)),wait=days?chainDays(key,days,n,sites,loadSize(key)):0;
    rows.push({key,n,loads,sites,days:wait});
    longest=Math.max(longest,wait);
  }
  return {rows,longest};
}
