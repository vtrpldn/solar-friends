import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {buildingRows,villageReport} from '../web/v02/weekend/village-report.js';
import {utilitySites, utilityStart} from '../web/v02/weekend/almanac-network.js';
import {stockMatches} from '../web/v02/weekend/almanac-trade.js';
import {productionAction, runProductionAction, foodPlanText} from '../web/v02/weekend/food-controls.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {pantryForecast} from '../web/v02/weekend/food-planning.js';
import {storageBreakdown} from '../web/v02/weekend/storage-ui.js';
import {MATERIALS, PROJECTS, storageCapacity, storedMaterials, queueWater} from '../web/v02/weekend/simulation.js';

// Paused presets can be inspected before the first food-storage tick.
for (const sandbox of [false,true]) {
  const {s,sites:[house]}=village({sandbox,buildings:['house','kitchen'],zero:true});
  s.people[0].home=house.id;
  delete s.foodStorage;
  const before=JSON.stringify(s);
  const report=villageReport(s), rows=buildingRows(s);
  assert.equal(report.built,2);
  assert.equal(report.issues.some(issue=>issue.screen==='food'),!sandbox);
  assert(rows.find(row=>row.id===house.id).residents.includes(s.people[0].name));
  assert(JSON.stringify(s)===before,'Opening village reports must leave a paused village unchanged');
}

const {s, sys, sites:[kitchen, house, lamp]} = village({
  buildings:['kitchen','house','streetlight'], zero:true, materials:{food:15},
});
const power = () => utilitySites(s, 'power', node => node.kind);
const water = () => utilitySites(s, 'water', node => node.kind);
const node = sys.nodes[kitchen.id];
node.enabled = false;
assert.equal(utilityStart(power()).filter, 'all', 'An intentionally idle kitchen is quiet');
assert.equal(productionAction(s,kitchen.id,'meals').label,'Switch kitchen on');
runProductionAction(s,kitchen.id,'meals');
assert(node.enabled);
assert.equal(s.materials.food,15);
assert.equal(s.operations?.length || 0,0);
assert.match(productionAction(s,kitchen.id,'meals').label,/Queue meal batch · 4 kg ingredients · 2 L water/);
runProductionAction(s,kitchen.id,'meals');
assert(productionAction(s,kitchen.id,'meals').disabled);
runProductionAction(s,kitchen.id,'meals');
assert.equal(s.materials.food,11);
assert.equal(s.operations.length,1);
node.enabled = false;
assert.deepEqual(utilityStart(power()),{filter:'attention', id:kitchen.id}, 'Off with a waiting job');
runProductionAction(s,kitchen.id,'meals');
assert.equal(s.materials.food,11);
assert.equal(s.operations.length,1);
Object.assign(sys.nodes[lamp.id],{demand:.015,power:1});
assert.match(power().find(row => row.node.id === lamp.id).text,/15 W requested · Supplied/);
sys.nodes[lamp.id].power = 0;
assert.deepEqual(utilityStart(power()),{filter:'attention',id: lamp.id});
assert.equal(utilityStart(water()).filter,'all');
sys.nodes[house.id].water[3]=15;
assert.deepEqual(utilityStart(water()),{filter:'attention',id:house.id});
assert.deepEqual(utilityStart(water(),{siteId:0}),{filter:'all',id:0}, 'The camp is a valid target');
assert.equal(utilityStart(water(),{filter:'connections'}).filter,'connections');

const {s: dry, sys: drySys, sites:[home]} = village({buildings:['house']});
dry.people[0].needs.hydration = 12;
drySys.nodes[home.id].enabled = false;
drySys.nodes[home.id].water[0] = 3;
drySys.nodes[0].water[0] = 0;
const targets = () => utilitySites(dry, 'water', n => n.kind);
assert.deepEqual(utilityStart(targets()), {filter:'attention', id:0}, 'Thirst never hides an empty camp tank');
assert.match(targets().find(row => row.node.id === home.id).text, /Switch on for 3.0 L/);
assert.match(targets().find(row => row.node.id === 0).text, /Carry water/);
assert.equal(queueWater(dry, -1, 0), '');
assert.match(targets().find(row => row.node.id === 0).text, /Water delivery queued/);
drySys.nodes[0].water[0] = 30;
assert.equal(utilityStart(targets()).filter,'all','Thirst alone is not a tank shortage');

const {s: pantry, sites:[store,tarp]} = village({
  buildings:['warehouse','tarp-stores'],zero:true,food:{meals:12},wood:9,
});
const forecast = pantryForecast(pantry);
assert.equal(forecast.target,23);
pantry.people[0].stockRun={picked:true,id:'meals',n:3,lots:foodChange(pantry,'meals',-3)};
assert.deepEqual(pantryForecast(pantry),forecast);
assert.match(foodPlanText(pantry),/23 portions needed for 1.5 days · 9 in stores · 3 on local deliveries/);
store.stores={wood:4};
tarp.stores={wood:2};
pantry.trade={orders:[{material:'wood',quantity:2,status:'queued'}]};
const capacity=storageCapacity(pantry);
const {base,shared,sites,receiving,reserved}=storageBreakdown(pantry,PROJECTS,capacity);
assert.deepEqual(shared,[tarp]);
assert.equal(base,600);
assert.equal(capacity,1200);
const count = items => Object.values(items).reduce((sum,n)=>sum+n,0);
assert.equal(storedMaterials(pantry), count(receiving)+count(reserved)+sites.reduce((n,p)=>n+count(p.stores),0)+3);
assert.deepEqual(stockMatches('resources',MATERIALS,'timber').flatMap(g=>g.ids), ['wood']);
assert.equal(stockMatches('resources',MATERIALS,'zzzz').length,0);
console.log('PASS Almanac switches and reservations, targeted utility warnings, forecast, storage and trade matches');
