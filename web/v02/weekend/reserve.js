import {nodeIndex} from './wild-land.js';

// Access is derived from the navigation graph. Never serialize routes or count
// cargo as stock. A tank in a crop plot can still be used for an urgent drink,
// but it is already committed to irrigation and is outside the household floor.
const access=new WeakMap();
export function forgetWaterAccess(s){access.delete(s);}
export function surveyWaterAccess(s,canReach){
 const index=nodeIndex(s.infrastructure);
 if(access.get(s)?.index===index)return;
 const blocked=new Set();
 for(const n of index.live)if(n.capacity?.[0]>0&&!cropTank(n)&&!canReach(n))blocked.add(n.id);
 access.set(s,{index,blocked});
}
export const cropTank=n=>['field','garden','greenhouse','orchard','grove','quintal','coffee'].includes(n?.kind);
export const householdTank=(s,n)=>n.enabled!==false&&!cropTank(n)&&!['wetland','coop','goat_pasture'].includes(n.kind)&&
 n.water[0]>=.5&&!access.get(s)?.blocked.has(n.id);
export const householdWater=s=>!s.infrastructure?.nodes?0:nodeIndex(s.infrastructure).live.reduce((v,n)=>v+(householdTank(s,n)?n.water[0]:0),0);
export function irrigationLimit(s,source,to){
 if(!s.commons||!cropTank(to)||!source||!householdTank(s,source))return Infinity;
 const trial=s.commons.trials?.find(t=>t.site===to.id);
 const floor=Math.max(s.commons.rules.reserve,trial?.reserve||0);
 const available=Math.max(0,householdWater(s)-floor);
 // Avoid stranding a sub-portion that was counted toward the agreed floor.
 const safe=available<source.water[0]&&source.water[0]-available<.5?source.water[0]-.5:available;
 return Math.max(0,safe);
}
export function irrigationOffer(s,source,to,requested){
 const available=irrigationLimit(s,source,to);
 if(s.commons&&cropTank(to)){
  const trial=s.commons.trials.find(t=>t.site===to.id);
  if(trial)trial.blockedWater=available<requested;
 }
 return Math.min(available,requested);
}
