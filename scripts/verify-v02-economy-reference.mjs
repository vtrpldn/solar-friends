import assert from 'node:assert/strict';
import {tripEstimate,GRID_TARIFF} from '../web/v02/weekend/economy-reference.js';
import {townDuration} from '../web/v02/weekend/world-settings.js';
import {transportCost} from '../web/v02/weekend/physical-trade.js';
import {financeSummary} from '../web/v02/weekend/finances.js';
import {GRID_POWER} from '../web/v02/weekend/infrastructure.js';
for(const [town,km,cost,minutes]of [['nearby',8,5.14,24],['drive',12,7.70,30],['remote',36,23.11,66]]){
 const q=tripEstimate(town);assert.equal(q.km,km);assert.equal(q.cost,cost);assert.equal(q.minutes,minutes);
 assert.equal(transportCost({worldSettings:{town}}),cost);assert(Math.abs(townDuration(town)*.45-minutes)<1e-9);
}
assert.equal(GRID_TARIFF,.95);assert.equal(GRID_POWER.tariff,GRID_TARIFF);
assert.equal(financeSummary({time:0,money:100,projects:[],infrastructure:{grid:{importing:2}}}).gridRate,1.9);
console.log('PASS distance/fuel/travel quotes and consistent electricity forecasts');

const {MATERIALS,PROJECTS}=await import('../web/v02/weekend/simulation.js');
assert.equal(MATERIALS.wood.price/MATERIALS.wood.quantity,36,'calibrated timber price');
assert.equal(MATERIALS.roofing.price/MATERIALS.roofing.quantity,40,'two square metres of roofing');
assert.equal(MATERIALS.compost.price/MATERIALS.compost.quantity,3,'compost per kg');
assert.equal(MATERIALS.tank.price,320,'500 L retail reference');
assert.equal(PROJECTS.well.materials.tank*500,2000,'new cistern buys its modeled tank volume');
assert.equal(PROJECTS.well.legacyMaterials.tank,1,'historical cistern bill retained');
console.log('PASS calibrated timber, tank retail and physical cistern bill');
