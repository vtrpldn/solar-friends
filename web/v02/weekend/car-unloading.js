// A parked car retains ownership of everything still aboard. Each leg starts
// at its door and only credits a load once the carrier reaches receiving.
import {materialMeasure} from './material-measures.js';
import {HAND_LOAD} from './production-hauling.js';
import {purchaseQuantity, leadQuantity, returnedFoodQuantity} from './trip-state.js';
import {equipmentSummary, finishBarrowLoad} from './equipment.js';
import {receiveBlueprintShipment} from './physical-trade.js';
import {takeFoodLots} from './food-storage.js';

const BARROW={kg:80,m3:.2};
const sum=lots=>lots.reduce((n,l)=>n+l.n,0);
const returns=(s,t)=>s.trade?.orders.find(o=>o.returnFood && t.exports?.includes(o.id) && o.foodLots.length);

// Prepaid building parts stay reserved until the whole order has reached
// receiving. A count into the manifest lets us resume a partial unload.
function manifestLeg(trip,limit) {
  let skip=trip.stagedUnits||0, units=0, kg=limit.kg, m3=limit.m3;
  for(const shipment of trip.shipments)for(const [id,n] of Object.entries(shipment.items)){
    if(skip>=n){skip-=n;continue;}
    const unit=materialMeasure(id), left=n-skip;
    const take=Math.min(left,Math.floor((kg+1e-8)/unit.kg),Math.floor((m3+1e-8)/unit.m3));
    // Bulky equipment travels separately. Goats are led individually.
    if(take<left)return units+take||1;
    units+=take;kg-=unit.kg*take;m3-=unit.m3*take;
    skip=0;
  }
  return units;
}

function nextLoad(s,t,materials,limit) {
  // Bring perishable returns inside first. Releasing a prepaid manifest
  // closes the project's pending order, so it must be the final handoff.
  const order=returns(s,t);
  if(!order && t.shipments){
    const n=manifestLeg(t,limit);
    return n ? {n,project:true} : null;
  }
  const bought=order ? 0 : leadQuantity(t,materials);
  if(!bought && !order)return null;
  const id=order ? order.material : t.material;
  const unit=materialMeasure(id);
  const count=Math.max(1,Math.min(Math.floor((limit.kg+1e-8)/unit.kg),Math.floor((limit.m3+1e-8)/unit.m3)));
  return {id,n:Math.min(count,bought||sum(order.foodLots)),...(order?{order:order.id}:{})};
}

export function pickUpLoad(s,t,materials) {
  const hand=nextLoad(s,t,materials,HAND_LOAD);
  if(!hand)return;
  if(t.barrow || (s.materials.wheelbarrow>0 && equipmentSummary(s,'wheelbarrow').available)){
    const larger=nextLoad(s,t,materials,BARROW);
    if(t.barrow || larger.n>hand.n){
      t.barrow=true;
      t.pickedAt=s.time;
      t.load=larger;
      return;
    }
  }
  t.load=hand;
}

export function unloadSpace(s,t,materials) {
  return purchaseQuantity(t,materials)+returnedFoodQuantity(s,t);
}

export function releaseBarrow(t) {
  delete t.barrow;
  delete t.pickedAt;
}

export function putDownLoad(s,t,materials,deliver) {
  const load=t.load;
  if(t.barrow){
    finishBarrowLoad(s,s.time-t.pickedAt);
    // Keep the same wheelbarrow on the empty walk back unless it needs repair.
    delete t.pickedAt;
    const {owned,broken,borrowers}=equipmentSummary(s,'wheelbarrow');
    if(owned-broken<borrowers.length)releaseBarrow(t);
  }
  delete t.load;
  delete t.unloadAt;
  if(load?.project){
    t.stagedUnits=(t.stagedUnits||0)+load.n;
    if(manifestLeg(t,HAND_LOAD))return false;
    receiveBlueprintShipment(s,t);
    return true;
  }else if(load){
    const order=load.order && s.trade.orders.find(o=>o.id===load.order);
    const lots=order ? order.foodLots : t.foodLots;
    const left=order ? sum(lots) : leadQuantity(t,materials);
    const n=Math.min(load.n,left);
    if(n>0)deliver(load.id,n,lots?takeFoodLots(lots,n):undefined);
    if(order)order.returnFood=!!order.foodLots.length;
    else if(!lots)t.remaining=left-n;
  }
  return !nextLoad(s,t,materials,HAND_LOAD);
}

export function validUnload(s,t,materials) {
  if(t.remaining!==undefined && (t.phase!=='unloading' || t.foodLots || t.saleOnly || t.project ||
      !Number.isInteger(t.remaining) || t.remaining<0 || t.remaining>materials[t.material].quantity))return false;
  if(t.stagedUnits!==undefined && (!Array.isArray(t.shipments) || !Number.isSafeInteger(t.stagedUnits) ||
      t.stagedUnits<1 || !manifestLeg(t,HAND_LOAD)))return false;
  if(t.toCar!==undefined && (t.phase!=='unloading' || t.toCar!==true))return false;
  if(t.retryAt!==undefined && (!Number.isFinite(t.retryAt) || t.retryAt<0 || t.person!==null))return false;
  if(t.spaceNeeded!==undefined && (!Number.isSafeInteger(t.spaceNeeded) || t.spaceNeeded<1 || t.person!==null))return false;
  if(t.barrow!==undefined && (t.barrow!==true || !t.person || (!t.load && !t.toCar) ||
      equipmentSummary(s,'wheelbarrow').borrowers.length>(s.materials.wheelbarrow||0)))return false;
  if(t.load && t.barrow && (!Number.isFinite(t.pickedAt) || t.pickedAt<0 || t.pickedAt>s.time))return false;
  if(t.load){
    if(t.phase!=='unloading' || !t.person || t.toCar || !Number.isSafeInteger(t.load.n) || t.load.n<1)return false;
    if(t.load.project)return !!t.shipments && t.load.n===manifestLeg(t,t.barrow?BARROW:HAND_LOAD);
    const id=t.load.id;
    if(!Object.hasOwn(materials,id))return false;
    if(t.load.order){
      if(!t.exports?.includes(t.load.order) || !s.trade?.orders.some(o=>o.id===t.load.order && o.returnFood && o.material===id))return false;
    }else if(id!==t.material || t.saleOnly || t.shipments || t.project)return false;
    if(!t.foodLots && !t.load.order && t.load.n>leadQuantity(t,materials))return false;
    const unit=materialMeasure(id),limit=t.barrow?BARROW:HAND_LOAD;
    if(t.load.n>1 && (t.load.n*unit.kg>limit.kg+1e-8 || t.load.n*unit.m3>limit.m3+1e-8))return false;
  }
  return true;
}
