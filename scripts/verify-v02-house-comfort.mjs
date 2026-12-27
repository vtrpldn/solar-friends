import assert from 'node:assert/strict';
import {village,advance,DAY} from './fixtures.mjs';
import {PROJECTS,queueProduction,restoreWithReason,save} from '../web/v02/weekend/simulation.js';
import {designBill,regionalDesign} from '../web/v02/weekend/production-plan.js';
import {climateBonus,comfortText,designEffects,homeRest,indoorTemperature,thermalMass,weathering,yearComfort} from '../web/v02/weekend/house-comfort.js';
import {CLIMATE_PROFILES} from '../web/v02/weekend/climate-profiles.js';

const key='home-family',bill=design=>designBill(PROJECTS[key],design);
const adobe=bill({wall:'adobe_bricks'}),openings=bill({fittings:'joinery'}),light=bill({wall:'lattice',frame:'cane_frame'});
// An original house is the yardstick, so existing villages rest as before.
assert.equal(climateBonus(31,14,{}),0);
assert.equal(homeRest({time:0,weather:{temperatureC:31}},{key,work:1},PROJECTS[key]),1);
assert(thermalMass(adobe)>thermalMass({})&&thermalMass(light)<thermalMass(adobe));
// Heavy walls beat a door and window set on a hot afternoon, and the two add up.
const hot=b=>indoorTemperature(31,15,b);
assert(hot(adobe)<hot(openings)-1);
assert(hot(openings)<hot({}));
assert(hot({...adobe,joinery:1})<hot(adobe));
assert(hot(light)>hot(adobe)+2);
// Every biome shows a difference worth choosing for.
for(const {temperatureC} of Object.values(CLIMATE_PROFILES)){
  assert(yearComfort(temperatureC,{...adobe,joinery:1}).sleep>=0);
  assert.equal(designEffects(adobe,PROJECTS[key].beds,temperatureC).length,4);
}
assert(weathering(adobe,true)>weathering({...adobe,plaster:1},true));
assert.equal(weathering({},true),1);
assert(Object.keys(regionalDesign('caatinga')).length);

// Finished homes can be improved, one job at a time.
const {s,sites:[house]}=village({buildings:[key],materials:{joinery:2,furniture:4}});
assert.match(comfortText(s,house,PROJECTS[key]),/Indoors now/);
assert.equal(queueProduction(s,house.id,'refit_openings'),'');
advance(s,{seconds:DAY,dt:.5,until:()=>s.operations.every(o=>o.done)});
assert.equal(house.billOfMaterials.joinery,1);
assert.match(queueProduction(s,house.id,'refit_openings'),/already fitted/);
assert.equal(queueProduction(s,house.id,'refit_furniture'),'');
advance(s,{seconds:DAY*1.5,dt:.5});
assert.equal(house.billOfMaterials.furniture,1);
assert(s.people.some(r=>r.rested?.bonus>0),'a furnished home gives rested residents a better day');
assert.equal(restoreWithReason(save(s)).reason||'','');
const broken=JSON.parse(save(s));
(broken.state||broken).people[0].rested={until:0,bonus:9};
assert(!restoreWithReason(JSON.stringify(broken)).state);
console.log('PASS house designs change indoor temperature, rest, work and wear, and homes can be refitted');
