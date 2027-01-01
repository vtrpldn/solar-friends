import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY} from './fixtures.mjs';
import {save,restore,enableFastNavigation,orderCraft,MATERIALS,supplyRun} from '../web/v02/weekend/simulation.js';
import {transportCost,deliveryFare} from '../web/v02/weekend/physical-trade.js';
import {STARTING_BUDGETS} from '../web/v02/weekend/starting-budgets.js';
import {craftAllowance} from '../web/v02/weekend/craft-shopping.js';
import {EQUIPMENT_LIFE,equipmentState} from '../web/v02/weekend/equipment.js';

function fixture(materials={},buildings=[]){
  const {s,sites:[bench]}=village({firstAid:0,seed:0,zero:true,wood:0,money:1000,emergencyFood:false,
    materials:{meals:60,'carpentry-tools':1,...materials},buildings:[{key:'supply-5',x:40,z:39},...buildings]});
  // These checks set their own limits. The opening one is checked at the end.
  s.craftBudget=0;
  if(materials.bucket)equipmentState(s).wear.bucket=EQUIPMENT_LIFE;
  return {s,bench};
}
const plan=s=>advance(s,{seconds:12,dt:.5});
const wait=(s,test,message)=>advanceUntil(s,test,{seconds:5000,dt:.5,message});
{
  const {s}=fixture({bucket:1});
  const cost=MATERIALS.repair_supplies.price+transportCost(s);
  plan(s);
  assert.equal(s.craftPurchases,undefined);
  s.craftBudget=cost-.01;
  plan(s);
  assert.equal(s.money,1000);
  s.craftBudget=cost;
  plan(s);
  assert.equal(s.trip?.material,'repair_supplies');
  assert(s.trip.person);
  assert.equal(s.money,1000-cost);
  assert.equal(craftAllowance(s).left,0);
  const loaded=restore(save(s));assert(loaded);enableFastNavigation(loaded);
  loaded.craftBudget=200;
  wait(loaded,()=>loaded.equipment.wear.bucket===0,'repair with purchased supplies');
  assert.equal(loaded.craftPurchases.spent,cost,'no duplicate purchases');
  s.craftBudget=1;
  assert.equal(craftAllowance(s).left,0);
  s.time+=DAY;
  assert.equal(craftAllowance(s).left,1);
  s.craftBudget=-1;
  assert.equal(restore(save(s)),null);
}
{
  const {s}=fixture({bucket:1,offcuts:1,hardware:1});
  s.craftBudget=300;
  wait(s,()=>s.equipment.wear.bucket===0,'make repair packs from local supplies');
  assert.equal(s.craftPurchases,undefined);
}
{
  const {s,bench}=fixture({'carpentry-tools':0});
  const supplies=['carpentry-tools','wood','tool_heads'];
  s.craftBudget=Number(supplies.reduce((sum,id)=>sum+MATERIALS[id].price+transportCost(s),0).toFixed(2));
  assert.equal(orderCraft(s,bench.id,'craft_garden-tools',1,false),'');
  assert.equal(s.craftOrders.length,1);
  wait(s,()=>s.materials['garden-tools']===1,'pick up tools and both inputs, then finish the waiting order');
  assert.equal(s.craftOrders.length,0);
  // One drive brings all three, so two of the three fares are never paid.
  assert.equal(s.craftPurchases.spent,Number((s.craftBudget-2*transportCost(s)).toFixed(2)));
  assert.equal(s.materials['carpentry-tools'],1);
  // The timber is carried in before the tool heads, so spare pieces may be sawn meanwhile.
  const sawn=s.operations.filter(o=>o.recipe==='saw_planks').reduce((n,o)=>n+o.input.wood,0);
  assert.equal(s.wood,MATERIALS.wood.quantity-2-sawn);
  assert.equal(s.materials.tool_heads,MATERIALS.tool_heads.quantity-1);
}
{
  const {s,bench}=fixture({hardware:1});
  assert.equal(orderCraft(s,bench.id,'craft_watering-can',1,false),'');
  s.craftBudget=100;
  s.autoCraft=false;
  plan(s);
  assert.equal(s.craftPurchases,undefined);
  s.autoCraft=true;
  plan(s);
  assert.equal(s.trip?.material,'plumbing');
  wait(s,()=>s.materials['watering-can']===1,'finish player order');
  assert.equal(s.craftPurchases.spent,MATERIALS.plumbing.price+transportCost(s));
}
{
  const {s}=fixture({bucket:1});
  s.deliveryOnly=true;
  const cost=MATERIALS.repair_supplies.price+deliveryFare(s,[{items:{repair_supplies:1}}]);
  s.craftBudget=cost-.01;
  plan(s);
  assert.equal(s.craftPurchases,undefined);
  s.craftBudget=cost;
  plan(s);
  assert.equal(s.delivery?.material,'repair_supplies');
  assert.equal(s.money,1000-cost);
}
{
  const {s}=fixture({bucket:1});
  assert(supplyRun(s,'wood',null,true));
  const paid=s.money;
  s.craftBudget=MATERIALS.repair_supplies.price;
  plan(s);
  assert.equal(s.trip?.material,'repair_supplies');
  assert.equal(s.money,paid-s.craftBudget);
}
{
  const {s,bench}=fixture();
  s.craftBudget=200;
  assert.equal(orderCraft(s,bench.id,'craft_trellis',1,true),'');
  wait(s,()=>s.materials.trellis===1,'prepare bamboo strips and rope from purchased inputs');
  assert.equal(s.craftPurchases.spent,MATERIALS.bamboo.price+MATERIALS.fibre.price+transportCost(s),'one drive brings both');
}
{
  const {s,bench}=fixture();
  bench.replenish={recipe:'craft_mats',target:2};
  s.craftBudget=200;
  wait(s,()=>s.materials.mats===2,'buy enough fibre for one batch across two trips');
  assert.equal(s.craftPurchases.spent,2*(MATERIALS.fibre.price+transportCost(s)));
}
{
  const {s}=fixture({'garden-tools':1,'produce-crates':1,hardware:1},[{key:'garden',x:46,z:39}]);
  s.craftBudget=MATERIALS.plumbing.price+transportCost(s);
  wait(s,()=>s.materials['watering-can']===1,'irrigation demand alone triggers a trip and crafting');
  assert.equal(s.craftPurchases.spent,s.craftBudget);
}
// A new village repairs its tools unasked, and buys new ones only above the cash reserve.
{
  const {s}=fixture({bucket:1});
  assert.equal(village().s.craftBudget,STARTING_BUDGETS.craft);
  s.craftBudget=STARTING_BUDGETS.craft;
  s.expansionReserve=1000;
  plan(s);
  assert.equal(s.trip?.material,'repair_supplies','a worn tool may use the reserve');
}
for(const reserve of [1000,400]){
  // One watering can short of parts, wanted by the residents rather than the player.
  const {s}=fixture({hardware:1},['garden']);
  s.craftBudget=STARTING_BUDGETS.craft;
  s.expansionReserve=reserve;
  plan(s);
  assert.equal(!!s.trip,reserve===400,'new equipment waits while savings are at the reserve');
}
console.log('PASS craft shopping limits, local repairs, trips, deliveries, shared transport and save/restore');
