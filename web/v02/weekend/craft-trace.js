// Follow supply evidence without attributing a fungible stock unit to an order.
// A dispatch reserves materials. Only the final handoff counts as delivery.
import {activeTrips,boughtItems} from './trip-state.js';
import {equipmentSummary} from './equipment.js';
import {quantityText} from './material-measures.js';

export function supplyTrail(s,id,materials){
  const evidence=[];
  for(const t of [...activeTrips(s),s.delivery]){
    if(!t||(t.material!==id||t.project||t.shipments||t.saleOnly)&&!t.also?.some(item=>item.id===id))continue;
    const n=boughtItems(t,materials)[id]||0;
    const carrier=s.people.find(r=>r.id===t.person);
    if(n>0)evidence.push('Paid · '+quantityText(id,n)+' outstanding · '+(t===s.delivery?'supplier truck':carrier?.name||'car awaiting unloading')+' · '+(t.status||t.phase||'delivery'));
    else if(t.foodSpoiled&&t.material===id)evidence.push('Cargo spoiled before handoff.');
  }
  for(const r of s.people)if(r.stockRun?.picked&&r.stockRun.id===id)
    evidence.push(r.name+' is carrying '+quantityText(id,r.stockRun.n)+' between stores.');
  const last=s.materialLedger?.entries.findLast(e=>e.id===id&&e.quantity>0&&
    ['town delivery','production delivery','supplier delivery'].includes(e.reason));
  if(last)evidence.push('Recorded receipt · '+quantityText(id,last.quantity)+' · '+last.reason+'.');
  return evidence;
}
export function toolTrail(s,id){
  const t=equipmentSummary({...s,equipment:structuredClone(s.equipment)},id);
  const lines=[t.available+' available'];
  if(t.borrowers.length)lines.push('in use by '+t.borrowers.join(', '));
  if(t.broken)lines.push(t.broken+' worn out');
  if(t.repairing)lines.push(t.repairing+' being serviced');
  return lines.join(' · ');
}
