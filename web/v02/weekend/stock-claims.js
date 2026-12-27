import {PARTS} from './craft-orders.js';
import {serviceParts} from './asset-upkeep.js';

// Stock that work already agreed is waiting to collect. Sales, automatic
// crafts and the trade preview must all leave it on the shelf. Jobs that have
// reserved their inputs no longer count, because those left the stores.
export function stockClaims(s,recipes={}){
  const claims={};
  const add=(items,n=1)=>{
    for(const [id,q] of Object.entries(items||{}))claims[id]=(claims[id]||0)+q*n;
  };
  for(const order of s.craftOrders||[]){
    const recipe=recipes[order.recipe],site=s.projects?.find(p=>p.id===order.site);
    if(!recipe||site?.removal||order.site!=null&&!site)continue;
    add(recipe.input,order.left);
    // Orders that make their own parts also need the raw materials for them.
    if(order.parts)for(const [id,n] of Object.entries(recipe.input)){
      const part=recipes[PARTS[id]];
      if(part)add(part.input,Math.ceil(Math.max(0,n*order.left-(s.materials[id]||0))/part.output[id]));
    }
  }
  // Animal care and soil care run even with automatic upkeep off.
  for(const job of s.upkeep?.jobs||[])
    if(!job.done&&!job.partsPaid&&(s.upkeep.automatic||job.requested||job.care||job.soil))add(serviceParts(job));
  // Planting and compost jobs collect their bags once the whole amount arrives.
  for(const op of s.operations||[])if(!op.done&&op.waitingSeeds)add(op.input);
  return claims;
}
