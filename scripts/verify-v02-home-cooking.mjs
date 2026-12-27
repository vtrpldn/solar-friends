// Crops in store count as food the kitchens can cook, the stove never runs out of wood,
// and first builds are supplied before anyone stockpiles stone and earth.
import assert from 'node:assert/strict';
import {village,DAY,HOUR,advance} from './fixtures.mjs';
import {homeMeals,stockFuel,fuelTarget} from '../web/v02/weekend/home-cooking.js';
import {purchaseWarning} from '../web/v02/weekend/money-ahead.js';
import {firstBuildsWaiting} from '../web/v02/weekend/first-builds.js';
import {PROJECTS,PROCESSES,MATERIALS,save,restoreWithReason} from '../web/v02/weekend/simulation.js';

const meals=s=>homeMeals(s,PROJECTS,PROCESSES).reduce((n,m)=>n+m.foodLots.reduce((k,l)=>k+l.n,0),0);
const greens=n=>[n,[{n,expires:3*DAY}]];
{
  const {s}=village({zero:true,buildings:['camp-kitchen'],food:{food:30,greens:greens(12)},materials:{logs:12}});
  assert(meals(s)>=12,'a stove, wood and 12 kg of greens promise at least 12 meals, got '+meals(s));
  assert.equal(meals(village({zero:true,food:{food:30,greens:greens(12)},materials:{logs:12}}).s),0,'no stove, no meals');
  assert.equal(meals(village({zero:true,buildings:['camp-kitchen'],food:{food:30,greens:greens(12)}}).s),0,'no wood, no meals');
}
{
  const {s}=village({zero:true,buildings:['camp-kitchen'],food:{greens:greens(12)}});
  assert.equal(meals(s),0,'with nothing else in store, shop as usual: supper cannot wait for a plan');
}
{
  const {s}=village({buildings:['camp-kitchen'],food:{greens:greens(12)},money:3000});
  s.materials.logs=0;
  assert(fuelTarget(s,PROJECTS,PROCESSES)>0,'a wood stove asks for a reserve');
  advance(s,{seconds:DAY});
  assert(s.materials.logs>0||s.operations.some(o=>/log|wood|branch/i.test(o.recipe||'')&&!o.done)||s.trade?.orders?.some(o=>o.material==='logs'),
    'an empty wood pile is restocked within a day');
  assert.equal(restoreWithReason(save(s)).error??null,null);
}
{
  const {s}=village({story:true,fast:false});
  assert.equal(firstBuildsWaiting(s,PROJECTS),false,'nothing placed, nothing waiting');
  assert.match(purchaseWarning(s,s.money,PROJECTS,PROCESSES,MATERIALS),/\S/,'spending everything is worth a warning');
  assert.equal(purchaseWarning(s,1,PROJECTS,PROCESSES,MATERIALS)||'','','a one-real purchase is not');
}
console.log('Home cooking, stove wood and first builds passed.');
