import assert from 'node:assert/strict';
import {village, advanceUntil} from './fixtures.mjs';
import {PROJECTS, maintainWater, queueSanitation, queueWater, restore, save} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {waterReserve} from '../web/v02/weekend/basic-needs.js';

{
  const {s, sites:[tank, spare, home], sys} = village({buildings:['water','well','house']});
  const route = state => autoConnectUtilities(state, PROJECTS).links.find(l=>l.kind==='fresh' && l.to===home.id);
  sys.nodes[tank.id].water[0] = 20;
  sys.nodes[spare.id].water[0] = 20;
  assert.equal(route(s).from, spare.id);
  route(s).enabled = false;
  sys.nodes[spare.id].water[0] = 0;
  assert.equal(route(s).from, tank.id);
  const loaded = restore(save(s));
  assert(loaded);
  loaded.infrastructure.nodes[spare.id].water[0] = 20;
  assert.equal(route(loaded).from, spare.id);
  assert.equal(route(loaded).enabled, false, 'refilling a cistern preserves the closed pipe');
  route(loaded).enabled = true;
  loaded.infrastructure.nodes[spare.id].water[0] = 0;
  assert.equal(route(loaded).enabled, true, 'the backup pipe has its own switch');
  loaded.infrastructure.nodes[spare.id].water[0] = 20;
  assert.equal(route(loaded).enabled, true, 'reopening the original pipe clears the opt-out');
}

{
  const {s, sys} = village({buildings:['water']});
  const camp = sys.nodes[0];
  camp.water[0] = 0;
  assert(waterReserve(s).empty);
  assert.equal(queueWater(s, -1, 0), '');
  const job = s.operations.find(o=>o.water);
  advanceUntil(s, ()=>job.phase==='deliver', {seconds:120});
  // Simulate pipes filling the tank while the carrier walks back.
  camp.water[0] = camp.capacity[0];
  advanceUntil(s, ()=>job.water.stagedAt, {seconds:120});
  assert.equal(job.water.amount, 12);
  assert.equal(camp.water[0], camp.capacity[0]);
  camp.water[3] = camp.capacity[3];
  const loaded = restore(save(s));
  assert(loaded);
  maintainWater(loaded);
  const service = loaded.operations.find(o=>o.site===0 && o.water?.service);
  assert(service, 'sealed fresh water waiting for space must not block sewage service');
  assert(queueSanitation(loaded, 0), 'a second service is still refused');
  const restoredCamp = loaded.infrastructure.nodes[0];
  advanceUntil(loaded, ()=>service.done, {seconds:300});
  assert.equal(restoredCamp.water[3], 0);
  assert(loaded.infrastructure.account.wasteRemoved >= camp.capacity[3]);
  assert(restore(save(loaded)));
}
{
  // A refill nobody has gone for waits out the rain. A full toilet tank must not wait with it.
  const {s, sys} = village({buildings:['water']});
  const camp = sys.nodes[0];
  camp.water[0] = 0;
  assert.equal(queueWater(s, -1, 0), '');
  camp.water[3] = camp.capacity[3];
  assert.equal(queueSanitation(s, 0), '');
  assert(queueSanitation(s, 0), 'a second service is still refused');
  const service = s.operations.find(o=>o.water?.service);
  advanceUntil(s, ()=>service.done, {seconds:300});
  assert.equal(camp.water[3], 0);
}
{
  // The last cupful of an irrigation load goes on the soil instead of holding the grove's job open.
  const {s, sites:[grove], sys} = village({buildings:['coffee']});
  const tank = sys.nodes[grove.id];
  tank.water[0] = tank.capacity[0] - 6;
  assert.equal(queueWater(s, -1, grove.id), '');
  const job = s.operations.find(o=>o.water && o.site===grove.id);
  // Hold the pipes back while somebody walks to the river.
  advanceUntil(s, ()=>job.phase==='deliver' || void (tank.water[0] = tank.capacity[0] - 6), {seconds:400});
  const level = tank.capacity[0] - job.water.amount + .4;
  const used = s.infrastructure.account.waterUsed;
  advanceUntil(s, ()=>job.done || /Destination full/.test(job.status) || void (tank.water[0] = level), {seconds:3200});
  assert(job.done, 'a leftover under a litre does not wait for space');
  assert(s.infrastructure.account.waterUsed >= used + .3, 'the spilled water is accounted for');
}
