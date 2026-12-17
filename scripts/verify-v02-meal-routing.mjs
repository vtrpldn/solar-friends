import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {PROJECTS,save,restore} from '../web/v02/weekend/simulation.js';
import {putAway} from '../web/v02/weekend/stores.js';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';

for(const portions of [1,2]){
  const {s,sites:[near,far]}=village({seed:0,zero:true,emergencyFood:false,food:{meals:portions+1},buildings:['warehouse','warehouse']});
  foodPolicy(s).automatic=false;
  assert.equal(putAway(near,PROJECTS,'meals',portions),portions);
  assert.equal(putAway(far,PROJECTS,'meals',1),1);
  const pair=s.people.slice(0,2);
  for(const r of pair)r.needs.hunger=5;
  advanceUntil(s,()=>pair.every(r=>r.needTask?.kind==='hunger'),{seconds:15,message:'two hungry residents choosing a shelf'});
  assert.equal(pair[0].needTask.shelf,near.id);
  assert.equal(pair[1].needTask.shelf,portions===1?far.id:near.id,'share the nearer shelf only when it has two servings');
  assert.equal(s.materials.meals,portions+1,'walking to a shelf does not debit stock');
  const loaded=restore(save(s));
  assert(loaded);
  advanceUntil(loaded,()=>loaded.people.slice(0,2).every(r=>r.needs.hunger>80),{seconds:150,message:'both residents eating after reload'});
  assert.equal(loaded.materials.meals,portions-1);
}
console.log('PASS simultaneous meals, shelf capacity and reload');
