export const activeTrips=s=>[s.trip,s.secondTrip].filter(Boolean);
// Food storage ages cargo before planning. Only surviving lots need shelf
// space or count toward the next meal. Project manifests have their own stock.
export function purchaseQuantity(trip,materials){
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
