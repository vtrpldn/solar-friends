import {cargoSize,TRADE_RULES,pendingExports,projectFreight} from './physical-trade.js';
import {uncollectedProjects} from './trip-state.js';
export function logisticsPolicy(s){return s.logisticsPolicy??={minimumLoad:0,maxWaitHours:2,urgent:false};}
// Outbound sales and inbound construction materials never occupy the
// vehicle together. A supplier truck cannot carry the village's exports.
export function dispatchReady(s,exportTrip=false,pending){
 const policy=logisticsPolicy(s);
 const exports=s.trade?.orders?.some(o=>o.status==='queued'&&!o.holdForPickup);
 const items={};
 let since,limits;
 if(exportTrip){
  if(!exports)return false;
  since=s.time;
  for(const o of pendingExports(s)){
   items[o.material]=(items[o.material]||0)+o.quantity;
   if(!o.holdForPickup)since=Math.min(since,o.created);
  }
  limits=TRADE_RULES;
 }else{
  pending??=uncollectedProjects(s);
  if(!pending.length){
   delete policy.waitingSince;
   if(!exports)policy.urgent=false;
   return false;
  }
  since=policy.waitingSince??=s.time;
  if(policy.minimumLoad===0||policy.urgent)return true;
  for(const p of pending)for(const [id,n]of Object.entries(p.pendingMaterials))items[id]=(items[id]||0)+n;
  limits=projectFreight(s,pending).limits;
 }
 const load=cargoSize(items);
 return policy.urgent||Math.max(load.kg/limits.cargoKg,load.m3/limits.cargoM3)>=policy.minimumLoad||s.time-since>=policy.maxWaitHours*60/.45;
}
export function validLogisticsPolicy(s){const p=s.logisticsPolicy;return p===undefined||(p&&Number.isFinite(p.minimumLoad)&&p.minimumLoad>=0&&p.minimumLoad<=1&&Number.isFinite(p.maxWaitHours)&&p.maxWaitHours>=0&&p.maxWaitHours<=24&&typeof p.urgent==='boolean'&&(p.waitingSince===undefined||(Number.isFinite(p.waitingSince)&&p.waitingSince>=0&&p.waitingSince<=s.time)));}
