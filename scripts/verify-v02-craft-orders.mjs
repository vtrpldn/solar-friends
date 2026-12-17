import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {releaseCraft,orderCraft,craftOrderStatus,save,restore,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {HAND_RECIPES} from '../web/v02/weekend/crafting.js';
import {recipeBalance} from '../web/v02/weekend/production-accounting.js';
import {siteMotion} from '../web/v02/weekend/site-actions.js';

for(const [id,r] of Object.entries(HAND_RECIPES)){
  assert(recipeBalance(id,r).lossKg>=0,id);
  const {s,sites:[bench]}=village({sandbox:true,story:true,zero:true,wood:0,
    materials:{...r.input,meals:80,'carpentry-tools':r.craft.tool?1:0},buildings:[{key:'supply-5',x:40,z:39}]});
  assert.equal(orderCraft(s,bench.id,id,1,false),'');
  assert.equal(s.operations[0].recipe,id);
  advanceUntil(s,()=>s.operations[0].done,{seconds:5000,dt:.5,message:id});
  const product=Object.keys(r.output)[0];
  assert(s.materials[product]>=r.output[product],id+' delivered');
  assert(restore(save(s)),id+' reload');
  for(let i=0;i<3;i++)assert.equal(siteMotion(r,id,r.work*(i+.5)/3),r.craft.motions[i]);
}
const {s,sites:[bench]}=village({sandbox:true,story:true,zero:true,wood:0,materials:{bamboo:2,fibre:3,meals:90},buildings:[{key:'supply-5',x:40,z:39}]});
assert(orderCraft(s,bench.id,'craft_trellis',0,true));
assert(orderCraft(s,bench.id,'craft_trellis',21,true));
assert(orderCraft(s,bench.id,'craft_trellis',1.5,true));
assert.equal(orderCraft(s,bench.id,'craft_trellis',2,true),'');
assert.equal(s.operations[0].recipe,'craft_strips');
assert.equal(s.materials.bamboo,1);
assert.equal(s.craftOrders[0].left,2);
const copy=restore(save(s));
assert.equal(releaseCraft(copy,copy.operations[0].id),'');
assert.equal(copy.materials.bamboo,2);
assert(releaseCraft(copy,copy.operations[0].id));
assert.equal(copy.materials.bamboo,2,'cannot refund twice');
const game=restore(save(s));
assert(game);
enableFastNavigation(game);
advanceUntil(game,()=>game.materials.trellis===2,{seconds:7000,dt:.5,message:'delivery of both trellises'});
assert.equal(game.craftOrders.length,0);
assert.equal(game.materials.fibre,0);
assert.equal(game.productionAccounting.batches.craft_strips,2,'only two poles split even if more bamboo was gathered');
assert.equal(game.materials.rope,0);
assert.equal(game.materials.strips,0);
assert.equal(orderCraft(game,bench.id,'craft_lattice',3,false),'');
assert.match(craftOrderStatus(game,game.craftOrders[0]).reason,/Missing|job/);
game.craftOrders[0].left=-1;
assert.equal(restore(save(game)),null);
console.log('PASS finite craft orders, automatic parts, delivery, conservation, reload, invalid orders and stage animations.');
