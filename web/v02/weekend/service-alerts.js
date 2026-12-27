// Repairs that cannot start because nothing may be bought for them. Reads the
// queued jobs only, so it stays quiet about wear that does not need service yet.
import {serviceCost,serviceParts} from './asset-upkeep.js';
import {brl} from './money.js';

const missingParts=(s,parts)=>Object.entries(parts).filter(([id,n])=>(id==='wood'?s.wood:s.materials[id]||0)<n).map(([id])=>id);

export function stalledRepairs(s,materials,{fare=()=>0}={}){
  const u=s.upkeep;
  if(!u||s.mode==='sandbox')return null;
  const stalled=[];
  for(const job of u.jobs){
    if(job.done||job.care||job.soil||job.partsPaid||!(u.automatic||job.requested))continue;
    const parts=serviceParts(job),missing=missingParts(s,parts);
    const packs=missing.map(id=>(materials[id].price||0)+fare(id));
    if(serviceCost(parts,materials)>u.dailyBudget)
      stalled.push({job,hint:'Raise the daily materials allowance to '+brl(Math.ceil(serviceCost(parts,materials)))+'.'});
    // One pack is bought at a time, so only the dearest has to fit the limit.
    else if(missing.length&&Math.max(...packs)>(u.restockBudget||0))
      stalled.push({job,hint:'Set daily repair shopping to '+brl(Math.ceil(Math.max(...packs)))+' or buy the parts in Resources.'});
  }
  return stalled.length?{count:stalled.length,...stalled[0]}:null;
}
