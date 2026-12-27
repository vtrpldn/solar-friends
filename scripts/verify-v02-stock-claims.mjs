// Automatic sales, the trade preview and the shopping planners agree on what waiting work needs.
import assert from 'node:assert/strict';
import {PROJECTS,PROCESSES,MATERIALS,automaticSales,materialCount,orderCraft,planField,saleReserves,residentWorkPlan,storageCapacity,storedMaterials,inboundStock,save,restoreWithReason,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {economyPolicies,salePreview,protectedStock} from '../web/v02/weekend/economy-policies.js';
import {cancelExport,pendingExports} from '../web/v02/weekend/physical-trade.js';
import {pantryForecast} from '../web/v02/weekend/food-planning.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {upkeep,serviceParts} from '../web/v02/weekend/asset-upkeep.js';
import {village,advance,DAY} from './fixtures.mjs';

const setup=(buildings=[],materials={})=>village({seed:0,zero:true,emergencyFood:false,money:20000,buildings,materials:{meals:20,...materials}});
const sellAll=(s,...ids)=>{for(const id of ids)economyPolicies(s).sales[id]={enabled:true,keep:0,above:0,daily:0};};
const sold=(s,id)=>(s.trade?.orders||[]).filter(o=>o.material===id&&o.status!=='cancelled').reduce((n,o)=>n+o.quantity,0);
const offer=(s,id)=>salePreview(s,id,MATERIALS,PROCESSES,materialCount,saleReserves(s));
const reload=s=>{const {state,reason}=restoreWithReason(save(s));assert(state,reason);enableFastNavigation(state);return state;};

// Fasteners delivered for a repair went straight back out, every day, and the
// warehouse was never serviced.
{
  const {s,sites:[store]}=setup([{key:'warehouse',x:40,z:39}],{tools:1});
  s.deliveryOnly=true;
  store.condition=60;
  Object.assign(upkeep(s),{restockBudget:1000,dailyBudget:1000});
  sellAll(s,'hardware');
  advance(s,{seconds:2*DAY,until:()=>store.condition>95});
  assert(store.condition>95,'the repair receives the fasteners bought for it');
  assert.equal(s.suppliers.hardware.units,MATERIALS.hardware.quantity,'one purchase is enough');
  assert.equal(sold(s,'hardware'),0);
}
// A due ration stays in store with automatic upkeep off. The rest can be sold.
{
  const {s,sites:[pen]}=setup([{key:'goat_pasture',x:40,z:39}]);
  upkeep(s).automatic=false;
  upkeep(s).jobs.push({target:pen.id,care:'goat_pasture',graze:false,work:0,partsPaid:false,done:false});
  const ration=serviceParts(s.upkeep.jobs[0]).fodder,pack=MATERIALS.fodder.quantity;
  s.materials.fodder=pack+ration;
  sellAll(s,'fodder');
  assert.equal(offer(s,'fodder').reserve,ration);
  automaticSales(s);
  assert.equal(s.materials.fodder,ration);
  s.upkeep.jobs[0].partsPaid=true;
  assert.equal(offer(s,'fodder').reserve,0,'collected feed is no longer claimed');
}
// Seed bags wait for the bed that ordered them, including after a reload.
{
  const {s}=setup();
  assert.equal(planField(s,35,24,[2,2]),'');
  const field=s.projects.at(-1);
  field.cultivation.beds.forEach(b=>{b.crop='corn';b.stage='prepared';});
  sellAll(s,'corn_seed');
  let v=s;
  advance(v,{seconds:60,until:()=>v.operations?.some(o=>o.waitingSeeds)});
  assert(v.operations?.some(o=>o.waitingSeeds));
  v=reload(v);
  advance(v,{seconds:DAY,until:()=>v.projects.find(p=>p.id===field.id).cultivation.beds.every(b=>b.stage==='growing')});
  assert(v.projects.find(p=>p.id===field.id).cultivation.beds.every(b=>b.stage==='growing'));
  assert.equal(v.suppliers.corn_seed.units,MATERIALS.corn_seed.quantity,'one bag covers both beds');
}
// Every batch still owed, and the raw materials for its parts, stays in store.
{
  const {s,sites:[bench]}=setup([{key:'supply-5',x:40,z:39}],{bamboo:24});
  s.autoCraft=false;
  assert.equal(orderCraft(s,bench.id,'craft_lattice',4,true),'');
  sellAll(s,'bamboo');
  const {left}=s.craftOrders[0],need=Math.ceil(left*PROCESSES.craft_lattice.input.strips/PROCESSES.craft_strips.output.strips);
  assert.equal(offer(s,'bamboo').reserve,need);
  const target=protectedStock(s,'bamboo',PROCESSES,10);
  assert.equal(target,need+10,'a stock target is kept on top of work that will use the material');
  s.craftOrders[0].site=-1;
  assert.equal(offer(s,'bamboo').reserve,0,'an order without a workshop claims nothing');
}
// Pieces gathered for a local building are kept until it can be planned.
{
  const {s}=setup([],{bamboo:0});
  s.industry={active:true,key:'home-lane',route:'local',design:{},orders:{}};
  const [id,n]=Object.entries(PROJECTS['home-lane'].materials).find(([key])=>MATERIALS[key].quantity&&key!=='wood');
  s.materials[id]=n;
  sellAll(s,id);
  assert.equal(offer(s,id).quantity,0);
  automaticSales(s);
  assert.equal(s.materials[id],n);
  s.industry.active=false;
  assert(offer(s,id).quantity>0,'a finished plan releases its stock');
}
// The preview repeats what the planner will do, including after a cancellation.
{
  const {s}=setup([],{bamboo:36});
  sellAll(s,'bamboo');
  assert(offer(s,'bamboo').quantity>0);
  automaticSales(s);
  for(const o of pendingExports(s))assert(cancelExport(s,o.id,(state,id,n,lots)=>foodChange(state,id,n,lots)));
  for(const o of s.trade.orders){o.surplus=true;o.cancelledDay=offer(s,'bamboo').day;}
  const after=offer(s,'bamboo'),stock=s.materials.bamboo;
  assert.equal(after.quantity,0);
  assert.match(after.reason,/tomorrow/);
  automaticSales(s);
  assert.equal(s.materials.bamboo,stock);
}
// Shopping, forecasts and sales read the same reserve when nobody has set one.
{
  const {s}=setup([],{meals:100});
  sellAll(s,'meals');
  delete s.foodReserveDays;
  assert.equal(offer(s,'meals').reserve,pantryForecast(s).target);
  s.foodReserveDays=3;
  assert.equal(offer(s,'meals').reserve,pantryForecast(s).target);
}
// Goods on the way need shelf space, so planners must not start a batch that
// would only stop with "Storage full".
{
  const {s,sites:[bench]}=setup([{key:'supply-5',x:40,z:39}],{bamboo:24});
  bench.replenish={recipe:'craft_strips',target:200};
  s.materials.fertilizer=(s.materials.fertilizer||0)+storageCapacity(s)-storedMaterials(s)-MATERIALS.bamboo.quantity;
  assert.match(residentWorkPlan(s,bench).reason,/^(?!.*storage)/i);
  s.trip={vehicle:0,person:0,material:'bamboo',phase:'away',left:100,duration:100};
  assert.equal(inboundStock(s),MATERIALS.bamboo.quantity);
  assert.match(residentWorkPlan(s,bench).reason,/storage/i);
}
console.log('PASS sales, previews and shopping protect repairs, feed, seeds, craft orders, building plans and one food reserve');
