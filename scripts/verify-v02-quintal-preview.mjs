import assert from 'node:assert/strict';
import {advanceUntil} from './fixtures.mjs';
import {createScalePreview} from '../web/v02/weekend/scale-preview.js';
import {enableFastNavigation,queueProduction,save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {availableWater,calcadaoStatus,setCalcadaoReserve} from '../web/v02/weekend/infrastructure.js';
import {harvestSignature} from '../web/v02/weekend/cultivation-models.js';
import {createAsset} from '../web/v02/library/catalog.js';

// Check the same plot using both real placement rules and the quick browser setup.
for(const validate of [true,false]){
  const preview=createScalePreview(validate,'quintal');
  const {state:s,reason}=restoreWithReason(save(preview));
  assert(s,reason);
  enableFastNavigation(s);
  const site=key=>s.projects.find(p=>p.key===key);
  const plot=site('quintal'),apron=site('calcadao'),rack=site('solar-dryer'),bank=site('seed-house');
  const sys=s.infrastructure;
  assert.equal(harvestSignature(plot,s),4);
  assert.equal(harvestSignature(rack,s),'empty');
  assert.equal(bank.stores.cowpea_seed,1);
  assert.equal(calcadaoStatus(sys,apron.id).plots,1);
  setCalcadaoReserve(sys,apron.id,26000);
  assert.equal(availableWater(sys,sys.nodes[plot.id]),5200);
  assert.equal(queueProduction(s,rack.id,'dry_corn'),'');
  assert.equal(harvestSignature(rack,s),'empty','reserved corn is still on its shelf');
  advanceUntil(s,()=>s.operations.some(o=>o.recipe==='dry_corn'&&o.phase==='growing'),
    {seconds:500,message:'load the dryer while tending the mixed plot'});
  assert.equal(harvestSignature(rack,s),'dry_corn');
  assert(calcadaoStatus(sys,apron.id).used>0,'the crop uses farm rain first');
  assert(restoreWithReason(save(s)).state);
}

function meshes(id,state){
  let count=0;
  createAsset(id,0,state).traverse(obj=>{if(obj.isMesh)count++;});
  return count;
}
assert(meshes('solar-dryer','empty')<meshes('solar-dryer','dry_corn'));
assert(meshes('quintal',0)<meshes('quintal',1));
assert(meshes('quintal',1)<meshes('quintal',4));
console.log('PASS Brazilian farm preview placement, working rainwater, seed shelves, trays, crop models and saves');
