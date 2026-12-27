import {fittedItems} from './field-fittings.js';
import {purchaseQuantity} from './trip-state.js';
import {physicalUnit} from './material-measures.js';
import {installedProjectMaterials} from './project-materials.js';
import {herdOf,HERD_SIZE} from './animal-care.js';
import {serviceParts} from './asset-upkeep.js';
// Ownership is derived from authoritative orders, never from rendered vehicles.
// Project materials stay project-owned while being hauled; a manifest is not a
// second copy of the same stock. Values are replacement estimates, not cash.
export function inventoryOwnership(s,projects,recipes,materials){
 const rows=Object.fromEntries(Object.keys(materials).map(id=>[id,{available:id==='wood'?s.wood:s.materials[id]||0,reserved:0,processing:0,transit:0,installed:0}]));
 const add=(items,bucket)=>{for(const [id,n]of Object.entries(items||{}))if(rows[id])rows[id][bucket]+=n;};
 for(const p of s.projects||[]){const d=projects[p.key];if(!d||p.natural||p.felled)continue;
  const bill=installedProjectMaterials(p,projects);
  add(bill,p.work>=d.work?'installed':'reserved');
  if(p.cultivation)add(fittedItems(p.cultivation.beds),'installed');
  if(p.solarUpgrade)add(recipes.solar_upgrade.input,'installed');
  if(p.coldStorage)add(recipes.cold_storage.input,'installed');
  if(p.desalination)add(recipes.desalination.input,'installed');
  if(p.key==='goat-pasture-empty'&&p.stocked)add({goats:2},'installed');
  if(herdOf(p)>1)add(d.kind==='coop'?{hens:HERD_SIZE.coop}:{goats:HERD_SIZE.goat_pasture},'installed');
 }
 for(const o of s.operations||[]){if(o.done||o.water||o.waitingSeeds)continue;const r=recipes[o.recipe];if(!r)continue;
  if(o.phase==='return')add(o.haulRemaining||o.returnItems||o.harvestOutput||r.output,o.returningToSite?'processing':'transit');else add(o.input||r.input,'processing');
 }
 for(const r of s.people||[])if(r.stockRun?.picked)add({[r.stockRun.id]:r.stockRun.n},'transit');
 for(const job of s.upkeep?.jobs||[])if(job.partsPaid&&!job.done)add(serviceParts(job),'processing');
 for(const o of s.trade?.orders||[])if(['queued','loaded'].includes(o.status))add({[o.material]:o.quantity},o.status==='queued'?'reserved':'transit');
 for(const o of s.trade?.orders||[])if(o.returnFood&&o.status==="spoiled")add({[o.material]:o.foodLots.reduce((n,l)=>n+l.n,0)},"transit");
 for(const t of [s.trip,s.secondTrip,s.delivery].filter(Boolean))if(!t.shipments&&!t.project&&!t.saleOnly)add({[t.material]:purchaseQuantity(t,materials)},'transit');
 const values={available:0,reserved:0,processing:0,transit:0,installed:0};
 for(const [id,row]of Object.entries(rows)){const price=(materials[id].price||0)/(materials[id].quantity||1);for(const k of Object.keys(values))values[k]+=row[k]*price;}
 return {rows,values};
}

export function physicalInventory(s,projects,recipes,materials){
 const {rows}=inventoryOwnership(s,projects,recipes,materials);
 return Object.fromEntries(Object.entries(rows).map(([id,row])=>{const {factor,unit}=physicalUnit(id);return [id,{unit,...Object.fromEntries(Object.entries(row).map(([location,n])=>[location,n*factor]))}];}));
}
