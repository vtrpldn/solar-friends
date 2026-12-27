import assert from 'node:assert/strict';
import {village,advance,DAY} from './fixtures.mjs';
import {enableFastNavigation,planField,restoreWithReason,save} from '../web/v02/weekend/simulation.js';
import {FITTINGS,fittedItems,fittingDemand,setFitting,supportFactor,waterFactor} from '../web/v02/weekend/field-fittings.js';

let {s}=village({seed:0,money:20000,emergencyFood:true,materials:{ollas:12,trellis:12,pipes:3}});
planField(s,35,24,[4,4],0,{crops:['cowpea']});
let field=s.projects.at(-1);
assert.equal(waterFactor(field,field.cultivation.beds[0]),1);
for(const id of Object.keys(FITTINGS))setFitting(field,id,true);
assert(Object.keys(fittingDemand(s,[field],()=>0)).length===3,'fields ask the workshops for fittings');
const all=p=>p.cultivation.beds.every(b=>b.fittings?.length===3);
for(let d=0;d<8&&!all(field);d++){
  advance(s,{seconds:DAY,dt:.5});
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  s=state;enableFastNavigation(s);
  field=s.projects.find(p=>p.key==='field');
}
assert(all(field),'residents fit every bed');
const bed=field.cultivation.beds[0];
assert(Math.abs(waterFactor(field,bed)-.8*.88)<1e-9);
assert.equal(supportFactor({supported:true}),1.15);
assert(field.cultivation.beds.some(b=>b.supported),'climbers use the trellis');
const items=fittedItems(field.cultivation.beds);
assert(items.ollas>0&&items.trellis>0&&items.pipes>0);
const broken=JSON.parse(save(s)),state=broken.state||broken;
state.projects.find(p=>p.key==='field').cultivation.beds[0].fittings=['rockets'];
assert(!restoreWithReason(JSON.stringify(broken)).state);
console.log('PASS fields take irrigation pots, drainpipes and trellises');
