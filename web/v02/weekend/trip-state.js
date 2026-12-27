export const activeTrips=s=>[s.trip,s.secondTrip].filter(Boolean);
// Food storage ages cargo before planning. Only surviving lots need shelf
// space or count toward the next meal. Project manifests have their own stock.
// A driver can bring back more than one thing. trip.material is unloaded first,
// then each entry of trip.also ({id,n}) takes its place.
export function purchaseQuantity(trip,materials){
 return leadQuantity(trip,materials)+(trip?.also||[]).reduce((n,item)=>n+item.n,0);
}
// Everything bought on this trip, by material. Project manifests are not included.
export function boughtItems(trip,materials){
 const items={},lead=leadQuantity(trip,materials);
 if(lead>0)items[trip.material]=lead;
 for(const {id,n} of trip?.also||[])items[id]=(items[id]||0)+n;
 return items;
}
export function nextItem(trip){
 const {id,n}=trip.also.shift();
 if(!trip.also.length)delete trip.also;
 for(const key of ['project','projects','shipments','stagedUnits','foodLots','foodSpoiled','quantity'])delete trip[key];
 trip.material=id;trip.saleOnly=false;trip.remaining=n;
}
export function validAlso(trip,materials){
 return trip.also===undefined||Array.isArray(trip.also)&&trip.also.length>0&&trip.also.length<=32&&
  trip.also.every(item=>!!item&&Object.hasOwn(materials,item.id)&&Number.isSafeInteger(item.n)&&item.n>0&&item.n<=materials[item.id].quantity);
}
export function leadQuantity(trip,materials){
 if(!trip||trip.saleOnly||trip.project||trip.shipments)return 0;
 if(trip.foodLots)return trip.foodLots.reduce((n,lot)=>n+lot.n,0);
 return trip.foodSpoiled?0:(trip.remaining??materials[trip.material]?.quantity??trip.quantity??0);
}
export function returnedFoodQuantity(s,trip){
 if(!trip?.exports?.length)return 0;
 let total=0;
 for(const order of s.trade?.orders||[])if(order.returnFood&&trip.exports.includes(order.id)){
  for(const lot of order.foodLots)total+=lot.n;
 }
 return total;
}
export function uncollectedProjects(s,except=null,sites=s.projects){
 const pending=sites.filter(p=>p.pendingMaterials).map(p=>({...p,pendingMaterials:{...p.pendingMaterials}}));
 if(!pending.length)return pending;
 for(const trip of [...activeTrips(s),s.delivery].filter(Boolean))if(trip!==except){
  if(trip.shipments)for(const shipment of trip.shipments){const p=pending.find(p=>p.id===shipment.project);if(p)for(const [id,n]of Object.entries(shipment.items))p.pendingMaterials[id]=Math.max(0,(p.pendingMaterials[id]||0)-n);}
  else if(trip.project!==undefined)for(const p of pending)if((trip.projects||[trip.project]).includes(p.id))p.pendingMaterials={};
 }
 return pending.filter(p=>Object.values(p.pendingMaterials).some(n=>n>0));
}
