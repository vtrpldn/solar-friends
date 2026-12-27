// While a young village still has buildings waiting, residents who can help build do that before
// stockpiling. Digging earth and stone "to have some" took as many hours as all five first builds.
import {tendedProjects} from './wild-land.js';

export const FIRST_BUILDS=8;
const seen=new WeakMap();
export function firstBuildsWaiting(s,defs){
  const last=seen.get(s);
  if(last?.time===s.time)return last.waiting;
  let built=0,waiting=false;
  for(const p of tendedProjects(s,defs)){
    const def=defs[p.key];
    if(def.natural||p.natural||p.key==='road')continue;
    if(p.work>=def.work){if(++built>=FIRST_BUILDS){waiting=false;break;}}
    // Materials still in town, or still being made here, give nobody anything to carry. Parts made
    // here may even need the earth and stone this would hold back.
    else if(!p.removal&&!p.pendingMaterials&&!p.localSupply)waiting=true;
  }
  seen.set(s,{time:s.time,waiting});
  return waiting;
}
// Only the residents' own idea of a reserve gives way, and only to hands a building can use:
// anyone left over still digs. Player orders, food, firewood and crafts are never held back.
export const yieldsToBuilding=(op,recipe)=>!!op.auto&&!op.craftReason&&!!(recipe.deposit||recipe.gathering&&!recipe.output.food);
