import {tradeDay,returnPickup,openTrip,canAdd,transportCost,deliveryFare} from './physical-trade.js';
import {activeTrips,boughtItems} from './trip-state.js';
import {supplierAvailable} from './supplier-stock.js';
import {spendableMoney} from './procurement-budget.js';
import {marketOpen} from './surplus-trade.js';
import {carriedStock} from './stores.js';
import {tendedProjects} from './wild-land.js';
import {PARTS} from './craft-orders.js';
import {villageCraftNeeds} from './craft-needs.js';
import {skillLevel,restoresTools,stalledForTools} from './crafting.js';
import {MAX_WALK} from './autonomous-work.js';

const cents=n=>Math.round(n*100);
export function craftAllowance(s){
  const day=tradeDay(s);
  const spent=s.craftPurchases?.day===day ? s.craftPurchases.spent : 0;
  return {day,spent,left:Math.max(0,cents(s.craftBudget||0)-cents(spent))/100};
}
export function validCraftBudget(s){
  const amount=n=>Number.isFinite(n)&&n>=0&&n<=100000&&cents(n)/100===n;
  const paid=s.craftPurchases;
  return (s.craftBudget===undefined||amount(s.craftBudget)) &&
    (paid===undefined||!!paid&&Number.isSafeInteger(paid.day)&&paid.day>=0&&paid.day<=tradeDay(s)&&amount(paid.spent));
}

// Look one batch ahead. Orders and targets already holding ingredients are
// operations, not a shopping list. Never buy an output to skip the craft.
export function shopForCrafts(s,defs,recipes,materials,api){
  if(!s.craftBudget || s.autoCraft===false || s.stage!=='playing' || s.mode==='sandbox' ||
      !marketOpen(s) || s.unpack && (!s.gear||s.gear.some((g,i)=>g.site&&!s.unpack.delivered.includes(i))))return;
  const {day,left,spent}=craftAllowance(s);
  const ride=returnPickup(s);
  if(!left || (s.deliveryOnly ? s.delivery : !ride && s.trip && s.secondTrip && !activeTrips(s).some(t=>canAdd(t))))return;
  const sites=tendedProjects(s,defs).filter(p=>['supply-5','workshop'].includes(defs[p.key]?.kind) &&
    !p.removal && p.work>=defs[p.key].work && s.infrastructure.nodes[p.id]?.enabled && !(p.noAccessUntil>s.time));
  if(!sites.length)return;
  const incoming=new Set();
  for(const t of [...activeTrips(s),s.delivery])for(const id of Object.keys(boughtItems(t,materials)))incoming.add(id);
  const active=(s.operations||[]).filter(o=>!o.done && !o.water);
  for(const op of active)for(const id of Object.keys(op.haulRemaining||op.returnItems||op.harvestOutput||recipes[op.recipe]?.output||{}))incoming.add(id);
  const {needs,spare}=villageCraftNeeds(s,recipes,defs,api.count);
  const requests=[];
  for(const [key,{priority,localOnly}] of needs){
    // Buy a repair pack directly only when residents cannot assemble one.
    if(key!=='craft_repair_supplies' && !localOnly)requests.push({key,priority,auto:true,parts:true});
  }
  for(const order of s.craftOrders||[])requests.push({...order,key:order.recipe,priority:-5});
  for(const p of sites){
    const target=p.replenish,r=recipes[target?.recipe];
    if(!r?.craft)continue;
    const id=Object.keys(r.output)[0];
    if(api.count(s,id)+carriedStock(s,id)<target.target && !incoming.has(id))
      requests.push({key:target.recipe,priority:-5,site:p.id});
  }
  const qualified=r=>s.people.some(person=>skillLevel(person,r.craft.skill)>=r.craft.level);
  const has=(id,n)=>api.count(s,id)+carriedStock(s,id)>=n || incoming.has(id);
  const canMake=(r,batches,direct)=>qualified(r) && (!r.craft.tool||has(r.craft.tool,1)) &&
    Object.entries(r.input).every(([id,n])=>spare(id,n*batches+(direct[id]||0))||incoming.has(id));
  const cash=cents(spendableMoney(s));
  // New equipment the player did not ask for leaves the cash reserve alone.
  const aboveReserve=cash-cents(s.expansionReserve||0);
  for(const request of requests.sort((a,b)=>a.priority-b.priority)){
    const {key,site,auto,parts}=request,r=recipes[key];
    if(!qualified(r))continue;
    const bench=sites.find(p=>{
      if(defs[p.key].kind!==r.kind || (!auto && p.id!==site))return false;
      const busy=active.filter(o=>o.site===p.id);
      const emergency=restoresTools(key) && busy.length && busy.every(o=>stalledForTools(s,o,recipes));
      return (emergency || (!busy.length && !(auto && p.replenish))) && api.walk(s,p)<=MAX_WALK;
    });
    if(!bench)continue;
    const short=[];
    if(r.craft.tool && !has(r.craft.tool,1))short.push(r.craft.tool);
    let impossible=false;
    for(const [id,n] of Object.entries(r.input)){
      if(has(id,n))continue;
      const part=recipes[id==='repair_supplies'?'craft_repair_supplies':PARTS[id]];
      if(part && (parts||r.equipmentRepair)){
        const batches=Math.ceil((n-api.count(s,id)-carriedStock(s,id))/part.output[id]);
        if(sites.some(p=>defs[p.key].kind===part.kind && !p.replenish) && canMake(part,batches,r.input))continue;
      }
      if(parts && !auto && part){
        // Explicit "make missing parts" orders need raw inputs at a workbench.
        if(!sites.some(p=>defs[p.key].kind===part.kind)||!qualified(part)){impossible=true;break;}
        if(part.craft.tool&&!has(part.craft.tool,1))short.push(part.craft.tool);
        for(const [k,q] of Object.entries(part.input))if(!has(k,q))short.push(k);
      }else short.push(id);
    }
    if(impossible || short.some(id=>!materials[id]?.quantity))continue;
    for(const id of short){
      const item=materials[id];
      const fare=ride || openTrip(s,id,materials) ? 0 : s.deliveryOnly ? deliveryFare(s,[{items:{[id]:item.quantity}}]) : transportCost(s);
      const cost=cents(item.price)+cents(fare);
      if(cost>cents(left)||cost>(auto&&!r.equipmentRepair&&!restoresTools(key)?aboveReserve:cash)||supplierAvailable(s,id,materials)<item.quantity)continue;
      // A failed free pickup must never fall back to an unbudgeted car trip.
      if(!api.buy(s,id,ride))continue;
      s.craftPurchases={day,spent:(cents(spent)+cost)/100};
      return {id,key,cost:cost/100};
    }
  }
}
