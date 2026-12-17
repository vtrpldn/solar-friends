// Shared by the shelf runner and the storage simulation. Each building has
// its own volume budget, and only the stock delivered there benefits.
export const COLD_STORAGE={litres:80,kw:.08,agingRate:.25};
export const FOOD_SAFE={litres:60,agingRate:2/3};
export const poweredCooler=n=>n?.coldStorage&&n.enabled&&n.coolingEnabled!==false&&n.power>.99;
export function coolingOrder(priority){
 const rank=id=>priority==='meals'?(id==='meals'?0:1):priority==='ingredients'?(id==='meals'?1:0):0;
 return (a,b)=>rank(a.id)-rank(b.id)||Number(!!b.lot.chilled)-Number(!!a.lot.chilled)||a.lot.expires-b.lot.expires||a.id.localeCompare(b.id);
}
