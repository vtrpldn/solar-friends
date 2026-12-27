// Farm models: the signature decides when a plot is rebuilt; the look lives in cultivation-look.js.
import {BIOLOGY,GAME_DAY} from './biological-production.js';
export {createCultivationModel,cropSample} from './cultivation-look.js';
// Stable visual stages. Empty trays, freshly sown beds and visible pods
// change geometry only on delivery, growth milestones and collection.
export function harvestSignature(p,s){
  const job=s.operations?.find(o=>o.site===p.id&&!o.done&&!o.water&&o.phase!=='return');
  if(p.key==='solar-dryer')return job?.inputsDelivered?job.recipe:'empty';
  if(s.mode==='sandbox')return 4;
  if(!job?.planted||job.droughtDamage>=1)return 0;
  const progress=1-job.growthRemaining/(BIOLOGY[job.recipe].days*GAME_DAY);
  return Math.min(4,1+Math.floor(progress*4));
}
export function cultivationSignature(p,s){return JSON.stringify([Math.floor(s.time/3200),(s.operations||[]).filter(o=>!o.done&&o.site===p.id&&o.farm).map(o=>[o.farm.bed,o.farm.action,Math.floor(o.work/o.farm.work*10)]),p.fieldSize,p.rotation,p.cultivation.beds.map(b=>[b.stage,b.crop,b.density,Math.floor(b.growth*20),Math.floor(b.moisture*5),Math.floor((b.droughtDamage||0)*5),Math.floor(b.cover*5),Math.floor((b.elapsed?b.stress/b.elapsed:0)*5)])]);}
