import assert from 'node:assert/strict';
import {village,addSite} from './fixtures.mjs';
import {MATERIALS,PROCESSES,automaticSales,materialCount,save,restore,sellMaterial,supplyRun,storedMaterials,storageCapacity} from '../web/v02/weekend/simulation.js';
import {foodChange,foodStorageStep} from '../web/v02/weekend/food-storage.js';
import {economyPolicies,salePreview} from '../web/v02/weekend/economy-policies.js';
import {buyerQuote} from '../web/v02/weekend/local-market.js';
import {exportSlots,fitsCargo,loadExports,pendingExports} from '../web/v02/weekend/physical-trade.js';
import {dispatchReady,logisticsPolicy} from '../web/v02/weekend/logistics-policy.js';
import {bookFavour,ensureCommunity} from '../web/v02/weekend/village-life.js';
import {dayShiftOffer,requestDayShift} from '../web/v02/weekend/outside-work.js';

// A partial batch straddles the produce stall's price change at 40 kg.
const {s:market}=village({food:{cassava:37}});
assert.equal(buyerQuote('cassava',MATERIALS.cassava).cents,1740);
for(let i=0;i<4;i++)assert(sellMaterial(market,'cassava'));
foodChange(market,'cassava',10);
economyPolicies(market).sales.cassava={enabled:true,keep:0,above:0,daily:0};
const preview=salePreview(market,'cassava',MATERIALS,PROCESSES,materialCount);
assert.equal(preview.revenue,14.96); // 3 kg at R$1.74, 7 kg at 80%, floor once to cents
automaticSales(market);
assert.equal(market.trade.orders.at(-1).cents,1496);
assert(restore(save(market)));

// 140 kg coming back and 192 kg going out are never a 332 kg load.
const {s:split}=village({wood:48});
const site=addSite(split,'shed',{built:false});
site.pendingMaterials={stone:7};
const policy=logisticsPolicy(split);
policy.minimumLoad=.7;
assert.equal(dispatchReady(split),false);
split.time+=100;
for(let i=0;i<4;i++)assert(sellMaterial(split,'wood'));
assert.equal(dispatchReady(split),false);
assert.equal(dispatchReady(split,true),false);
split.time=policy.maxWaitHours*60/.45;
assert(dispatchReady(split));
assert.equal(dispatchReady(split,true),false,'exports have their own waiting time');
split.time+=100;
assert(dispatchReady(split,true));

// Partially spoiled exports still occupy space until the vehicle returns.
const {s:car}=village({materials:{stone:12,bamboo:36},food:{meals:[12,[{n:1,expires:1},{n:11,expires:5000}]]}});
assert(sellMaterial(car,'meals'));
assert(supplyRun(car,'meals',null,true));
car.time+=2;
foodStorageStep(car,PROCESSES,MATERIALS);
assert(car.trade.orders[0].returnFood);
assert(sellMaterial(car,'stone'));
for(let i=0;i<3;i++)assert(sellMaterial(car,'bamboo'));
assert(fitsCargo(loadExports(car,car.trip)));
assert.equal(pendingExports(car).length,1);
assert(restore(save(car)));
const missingCargo=JSON.parse(save(car));
delete missingCargo.trade.orders[0].foodLots;
assert.equal(restore(JSON.stringify(missingCargo)),null,'a returning load must have a lot list');

// The unsold eleven portions still have to come back to the village.
car.deliveryOnly=true;
car.materials.stone+=storageCapacity(car)-storedMaterials(car)-22;
assert(!supplyRun(car,'wood'),'returning portions need room, even on a sale-only trip');
car.materials.stone--;
assert(supplyRun(car,'wood'),'the spoiled portion no longer takes up a shelf slot');

// One-egg orders can fill the 100-entry trade ledger while a car boards.
const {s:small}=village({zero:true,wood:0});
for(let i=0;i<100;i++){
 const id=i<96?'eggs':'milk';
 foodChange(small,id,1);
 assert(sellMaterial(small,id));
 if(i===0)assert(supplyRun(small,id,null,true));
 if(i===31)assert.equal(exportSlots(small),1);
 if(i>=32)loadExports(small,small.trip);
}
assert.equal(exportSlots(small),0);
foodChange(small,'milk',1);
assert.equal(sellMaterial(small,'milk'),false);
assert.equal(small.materials.milk,1);
assert(restore(save(small)));

// A booked favour cannot also become a paid workday.
const {s:help}=village(),worker=help.people[0];
ensureCommunity(help).farms.acude.owed=1;
assert(bookFavour(help,worker,'acude'));
assert.equal(dayShiftOffer(help,worker).pay,0);
assert.equal(requestDayShift(help,worker),false);
assert(restore(save(help)));
console.log('PASS partial market pricing, directional freight, spoiled cargo, queue limits and mutually exclusive workdays');
