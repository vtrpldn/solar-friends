import assert from 'node:assert/strict';
import {village, advanceUntil} from './fixtures.mjs';
import {enableFastNavigation, restore, save, sellMaterial, tick} from '../web/v02/weekend/simulation.js';
import {cancelExport, cargoSize, transportCost} from '../web/v02/weekend/physical-trade.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';

import {exportStatus} from '../web/v02/weekend/economy-controls.js';
import {brl} from '../web/v02/weekend/money.js';

function queue(money) {
  const {s} = village({money, materials:{stone:12}, emergencyFood:false, grid:false});
  assert(sellMaterial(s,'stone'));
  const o = s.trade.orders[0];
  assert.equal(cargoSize({stone:o.quantity}).kg,240);
  s.time = s.trade.dispatchAt;
  return s;
}
for (const money of [1.04,.86,7.69,7.70]) {
  const s = queue(money);
  assert.equal(transportCost(s),7.70);
  const status = exportStatus(s,s.trade.orders[0]);
  if (money<7.70) {
    assert(status.includes('dedicated trip needs '+brl(7.70)));
    assert(status.includes(brl(money)+' available'));
  } else assert.equal(status,'Queued for town');
  tick(s,.1);
  assert.equal(s.trade.orders[0].status,money<7.70?'queued':'loaded');
  assert.equal(s.money,money<7.70?money:0);
  assert.equal(!!s.trip,money>=7.70);
}

const tired = queue(7.70);
for (const r of tired.people) r.energy=35;
assert.equal(exportStatus(tired,tired.trade.orders[0]),'Queued · All drivers need rest');
tick(tired,.1);
assert.equal(tired.trade.orders[0].status,'queued');
assert.equal(tired.money,7.70);
tired.people[0].energy=36;
tick(tired,.1);
assert.equal(tired.trade.orders[0].status,'loaded');

const cancelled = restore(save(queue(.86)));
assert(exportStatus(cancelled,cancelled.trade.orders[0]).includes(brl(.86)+' available'));
assert.equal(cancelled.materials.stone,0);
assert(cancelExport(cancelled,1,foodChange));
assert(!cancelExport(cancelled,1,foodChange));
const back = restore(save(cancelled));
assert.equal(back.materials.stone,12);
assert.equal(back.money,.86);
assert.equal(back.trade.dispatchAt,0);
assert.equal(back.trade.market.stone.units,0);

// A car that has already paid for food and fuel can take new cargo for free.
const {s:car} = village({money:67.70, materials:{stone:12,food:4,meals:0}, grid:false});
tick(car,.1);
assert.equal(car.money,0);
assert(sellMaterial(car,'stone'));
const shared = restore(save(car));
enableFastNavigation(shared);
assert(exportStatus(shared,shared.trade.orders[0]).includes('dedicated trip'));
shared.trade.orders[0].holdForPickup=true;
assert.equal(exportStatus(shared,shared.trade.orders[0]),'Shared trip only');
tick(shared,.1);
assert.equal(shared.trade.orders[0].status,'loaded');
assert.deepEqual(shared.trip.exports,[1]);
assert(!cancelExport(shared,1,foodChange));
const road = restore(save(shared));
enableFastNavigation(road);
advanceUntil(road,()=>road.trip?.phase==='inbound',{seconds:900,dt:.5});
assert.equal(road.trade.orders[0].status,'sold');
assert.equal(road.money,road.trade.orders[0].cents/100);
assert.equal(road.finances.categories.transport,-7.70);
assert.equal(road.finances.categories.household,-60);
assert.equal(restore(save(road)).money,road.money);
