import {ITEMS} from './items.js';
import {EQUIPMENT_LIFE,equipmentSummary} from './equipment.js';
import {PARTS} from './craft-orders.js';
import {designBill} from './production-plan.js';
import {tendedProjects} from './wild-land.js';
import {serviceParts} from './asset-upkeep.js';
import {targetReserves} from './building-policy.js';
import {CROP_CARE} from './biological-production.js';

export const REPAIR_AT=.8;
const irrigated=[...new Set(Object.values(CROP_CARE).map(c=>c.kind))];

// A new plan is derived from available stock after each reservation. Nothing
// here owns materials or persists a second queue that can go stale.
export function villageCraftNeeds(s,recipes,defs,count){
  const sites=tendedProjects(s,defs);
  const pending={},keep=targetReserves(s,sites,recipes),needs=new Map();
  function add(stock,items,n=1){
    for(const [id,q] of Object.entries(items||{}))stock[id]=(stock[id]||0)+q*n;
  }
  for(const op of s.operations||[])if(!op.done && !op.water && !op.farm)
    add(pending,op.haulRemaining||op.returnItems||op.harvestOutput||recipes[op.recipe]?.output);
  for(const t of [s.trip,s.secondTrip,s.delivery]){
    if(t?.material&&!t.saleOnly&&!t.project&&!t.shipments&&!t.foodSpoiled)
      pending[t.material]=(pending[t.material]||0)+(t.remaining??t.quantity??1);
  }
  for(const order of s.craftOrders||[]){
    const r=recipes[order.recipe];
    if(!r || !sites.some(p=>p.id===order.site && !p.removal))continue;
    add(pending,r.output,order.left);
    add(keep,r.input,order.left);
    if(order.parts)for(const [id,n] of Object.entries(r.input)){
      const part=recipes[PARTS[id]];
      if(part)add(keep,part.input,Math.ceil(Math.max(0,n*order.left-count(s,id))/part.output[id]));
    }
  }
  for(const j of s.upkeep?.jobs||[])if(!j.done&&!j.partsPaid&&(j.requested||s.upkeep.automatic))add(keep,serviceParts(j));
  const plan=s.industry;
  const bill=plan?.active && plan.key && plan.route!=='buy' ? designBill(defs[plan.key],plan.design) : {};
  add(keep,bill);
  const have=id=>(count(s,id)||0)+(pending[id]||0);
  const spare=(id,q)=>(count(s,id)||0)-q>=Math.max(keep[id]||0,s.economyPolicies?.sales?.[id]?.keep||0);
  const offer=(key,priority,why,localOnly=false)=>{
    if(recipes[key] && (!needs.has(key)||needs.get(key).priority>priority))needs.set(key,{priority,why,localOnly});
  };
  // Repair existing units before adding capacity. Worn or loaned tools
  // remain owned and never count as missing stock.
  for(const [id,wear] of Object.entries(s.equipment?.wear||{})){
    if(wear<REPAIR_AT*EQUIPMENT_LIFE || !ITEMS[id]?.durable)continue;
    const tool=equipmentSummary(s,id);
    if(!tool.owned||tool.repairing||tool.borrowers.length)continue;
    const name=ITEMS[id].name;
    const priority=(tool.broken ? -10 : -6)-(id==='carpentry-tools'?1:0);
    if(!have('repair_supplies'))offer('craft_repair_supplies',priority,'Repair packs needed for '+name.toLowerCase());
    offer('repair_'+id,priority,tool.broken ? name+' broken' : name+' near the wear limit');
  }

  const kinds={};
  for(const p of sites){
    const d=defs[p.key];
    if(!d||p.removal||p.work<d.work||s.infrastructure?.nodes[p.id]?.enabled===false)continue;
    kinds[d.kind]=(kinds[d.kind]||0)+1;
  }
  const sum=keys=>keys.reduce((n,k)=>n+(kinds[k]||0),0);
  const gardens=sum(['garden','cultivation','greenhouse']);
  const fruit=sum(['quintal','orchard','grove','coffee']);
  const irrigation=sum(irrigated);
  const tasks=(s.operations||[]).filter(o=>!o.done);
  const waterRuns=tasks.filter(o=>o.water && !o.water.service).length;
  const crew=Math.ceil(s.people.length/5);
  const parallel=n=>Math.min(crew,Math.ceil(n/3));
  function request(id,target,why,priority=-3,localOnly=false){
    const key='craft_'+id,r=recipes[key];
    if(!r || have(id)>=target)return;
    offer(key,priority,why,localOnly);
    // Only commit to components of a feasible final batch. Never convert a
    // scarce input just to leave the result waiting for a missing purchase.
    const steps=[];
    const costs={};
    for(const [input,q] of Object.entries(r.input)){
      if(spare(input,q)){costs[input]=(costs[input]||0)+q;continue;}
      if(have(input)>=q)return;
      const part=recipes[PARTS[input]];
      if(!part)return;
      steps.push(PARTS[input]);
      add(costs,part.input,Math.ceil((q-have(input))/part.output[input]));
    }
    if(Object.entries(costs).every(([k,n])=>spare(k,n)))
      for(const part of steps)offer(part,priority,'Preparing parts · '+why,localOnly);
  }
  request('garden-tools',parallel(gardens+(kinds.compost||0)),'Garden and compost work');
  request('watering-can',parallel(irrigation),'Crop irrigation');
  request('harvest-basket',parallel(fruit),'Fruit and coffee harvests');
  request('produce-crates',parallel(gardens+fruit),'Carrying produce to storage');
  request('bucket',Math.min(crew,Math.max(waterRuns,sum(['well','groundwater-well','water-storage','water-pump'])?1:0)),'Hauling water');
  if((have('soap') || s.equipment?.soapLeft>0) && (sum(['eco_toilet','home']) || tasks.some(o=>o.water?.service)))
    request('cleaning-kit',1,'Servicing waste tanks');
  if(kinds.workshop && (s.trip||s.secondTrip||sites.some(p=>p.pendingMaterials)||s.opening?.townTrips))
    request('wheelbarrow',s.secondTrip?2:1,'Unloading town supplies');
  for(const id of ['trellis','lattice','mats','rope','planks','handles','strips'])
    if(bill[id])request(id,bill[id],'Materials for '+defs[plan.key].name,-4,plan.route==='local');
  return {needs,spare};
}
