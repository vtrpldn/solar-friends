// A serving split between two stores must feed someone, and food nobody can take must not
// keep a village from drinking and sleeping. Both froze a poor village for days.
import assert from 'node:assert/strict';
import {village,advance,HOUR} from './fixtures.mjs';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {eatMeal,foodPortions,shelfMeal} from '../web/v02/weekend/food-storage.js';

const eggs=(s,parts)=>{
  for(const id of ['meals','food','eggs','milk']){s.materials[id]=0;s.foodStorage.lots[id]=[];}
  for(const [site,n] of parts){s.materials.eggs+=n;s.foodStorage.lots.eggs.push({n,site,expires:s.time+9*24*HOUR});}
};
const setup=()=>{
  const {s,sites:[pantry]}=village({story:true,emergencyFood:false,money:0,materials:{eggs:4},buildings:['camp-kitchen']});
  foodPolicy(s).automatic=false;
  foodPortions(s);shelfMeal(s,0);
  return {s,pantry};
};
{
  const {s,pantry}=setup();
  eggs(s,[[pantry.id,3],[0,1]]);
  assert.equal(foodPortions(s),1);
  assert(!shelfMeal(s,pantry.id)&&!shelfMeal(s,0),'neither store holds a whole serving');
  assert(eatMeal(s,pantry,true),'the parts make a meal');
  assert.equal(s.materials.eggs,0);
  assert(!eatMeal(s,pantry,true),'and only one');
}
{
  // A whole serving elsewhere is not taken from here.
  const {s,pantry}=setup();
  eggs(s,[[pantry.id,3],[0,5]]);
  assert(!eatMeal(s,pantry,true),'the crates have a whole serving to walk to');
  assert.equal(s.materials.eggs,8);
}
{
  const {s,pantry}=setup();
  eggs(s,[[pantry.id,3],[0,1]]);
  for(const r of s.people)Object.assign(r.needs,{hunger:4,hydration:30});
  advance(s,{seconds:12*HOUR});
  assert(s.people.every(r=>r.needs.hydration>10),'hungry friends still drink: '+s.people.map(r=>Math.round(r.needs.hydration)));
  assert(s.people.every(r=>r.energy>10),'and rest');
}
console.log('PASS split servings feed someone and hunger never blocks water or rest');
