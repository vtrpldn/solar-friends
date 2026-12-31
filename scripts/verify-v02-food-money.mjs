// Money and food over a year: residents offer paid days when groceries cannot be bought, pick
// ripe crops as the kitchen needs them, count those before shopping, put water first when crops
// wilt, and the village hears about falling savings weeks ahead.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,PROCESSES,MATERIALS,holdInGround,planField,fieldPlacementError,save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {CROPS} from '../web/v02/weekend/crops.js';
import {homeMeals} from '../web/v02/weekend/home-cooking.js';
import {cancelDayShift} from '../web/v02/weekend/outside-work.js';
import {workForFood} from '../web/v02/weekend/work-for-food.js';
import {savingsLast,weekAhead} from '../web/v02/weekend/money-ahead.js';
import {own,lentBy} from '../web/v02/weekend/resident-money.js';
import {defaults,found} from '../web/v02/weekend/commons.js';
import {setShift} from '../web/v02/weekend/shift-roster.js';
import {villageShortages} from '../web/v02/weekend/build-order.js';
import {villageAlerts} from '../web/v02/weekend/village-alerts.js';

const booked=s=>s.people.filter(r=>r.dayShiftBooked);
{ // Broke, with an empty larder: enough people offer, never everybody, and it feeds the village.
  const {s}=village({zero:true,money:0,time:6*HOUR});
  advance(s,{seconds:60});
  const first=booked(s);
  assert(first.length>=1&&first.length<=3,'one to three of five offer, got '+first.length);
  assert(s.log.some(line=>line.includes('paid day in town')),'the village is told why');
  // Sent home, they stay home that day.
  const [r]=first;
  cancelDayShift(s,r);workForFood(s,MATERIALS);
  assert(!r.dayShiftBooked,'a cancelled offer is not made again the same day');
  assert.equal(restoreWithReason(save(s)).error??null,null);
  advanceUntil(s,()=>s.people.some(r=>own(r)>0||lentBy(s,r.id)>0),{seconds:3*DAY,message:'wages arrive'});
  advanceUntil(s,()=>(s.finances?.categories.household||0)<0,{seconds:DAY,message:'wages buy groceries'});
}
{ // With an agreement, people on the garden water rota offer last, and nobody starves for a meeting.
  const some=village({story:true,zero:true,money:0,time:6*HOUR}).s;assert(found(some,defaults()));
  some.commons.assigned=some.people.slice(0,2).map(r=>r.id);
  advance(some,{seconds:60});
  assert(booked(some).length>=1&&booked(some).every(r=>!some.commons.assigned.includes(r.id)),'the others offer first');
  const {s}=village({story:true,zero:true,money:0,time:6*HOUR});assert(found(s,defaults()));
  s.commons.assigned=s.people.map(r=>r.id);
  advance(s,{seconds:60});
  assert(booked(s).length>=1&&booked(s).length<=3,'a rota of everybody still sends someone');
  assert.equal(s.commons.queue.length,0,'without asking the group');
  advanceUntil(s,()=>(s.finances?.categories.household||0)<0,{seconds:4*DAY,message:'the rota village buys groceries'});
}
{ // Money in hand, automatic buying off, or food in store: nobody is sent.
  const {s}=village({zero:true,money:2000,time:6*HOUR});advance(s,{seconds:60});assert.equal(booked(s).length,0);
  const off=village({zero:true,money:0,time:6*HOUR,emergencyFood:false}).s;advance(off,{seconds:60});assert.equal(booked(off).length,0);
  const fed=village({zero:true,money:0,time:6*HOUR,food:{food:20}}).s;advance(fed,{seconds:60});assert.equal(booked(fed).length,0,'over a day of food is no emergency');
}
{ // Weekday workers who already cover tomorrow's food leave the others at home.
  const {s}=village({zero:true,money:0});
  s.people.slice(0,2).forEach(r=>setShift(s,r,8));
  assert.equal(workForFood(s,MATERIALS).length,0);
}
const field=(s,crop)=>{
  let at;
  for(let z=s.stock.z-20;z<=s.stock.z+20&&!at;z++)for(let x=s.stock.x-20;x<=s.stock.x+20&&!at;x++)if(!fieldPlacementError(s,x,z,[6,8]))at=[x,z];
  assert.equal(planField(s,...at,[6,8],0,{crops:[crop]}),'');
  const p=s.projects.at(-1);
  return {p,beds:p.cultivation.beds};
};
const ripen=(s,beds)=>{for(const b of beds)Object.assign(b,{stage:'harvestable',growth:1,ripeAt:s.time,moisture:.7,elapsed:1,stress:0});};
{ // Ripe greens wait in the bed while a day of picked crops is in store, and only while they stay whole.
  const {s}=village({zero:true,buildings:['camp-kitchen'],food:{greens:15},materials:{logs:12}});
  const bed={crop:'greens',ripeAt:s.time};
  assert(holdInGround(s,bed));
  assert(!holdInGround(s,{...bed,ripeAt:s.time-(CROPS.greens.window-1)*DAY}),'picked before the yield falls');
  assert(!holdInGround(s,{...bed,crop:'pumpkin'}),'a crop that keeps goes to the stores at once');
  s.projects.length=0;assert(!holdInGround(s,bed),'without a kitchen there is no reason to wait');
}
{ // A ripe field counts before the shopping does, and the pick is spread over more than a day.
  const {s}=village({zero:true,buildings:['camp-kitchen'],food:{food:24},materials:{logs:30},money:3000});
  const {beds}=field(s,'greens');
  const count=ripe=>homeMeals(s,PROJECTS,PROCESSES,ripe).reduce((n,m)=>n+m.foodLots.reduce((k,l)=>k+l.n,0),0);
  assert.equal(count(true),0);
  ripen(s,beds);
  assert.equal(count(false),0);assert(count(true)>=12,'ripe beds promise meals');
  advance(s,{seconds:DAY/2});
  assert(beds.some(b=>b.stage==='harvestable'),'the whole field is not picked at once');
  assert(beds.some(b=>b.stage!=='harvestable'),'picking has begun');
  advance(s,{seconds:4*DAY});
  assert(!beds.some(b=>b.stage==='harvestable'),'nothing is left to spoil in the beds');
  assert.equal(restoreWithReason(save(s)).error??null,null);
}
{ // Wilting crops are a water shortage, so a pump goes ahead of comforts.
  const {s}=village({buildings:['camp-kitchen']});
  const {beds}=field(s,'greens');
  for(const b of beds)Object.assign(b,{stage:'growing',moisture:.6});
  assert(villageShortages(s,PROJECTS).water.level<2);
  beds.forEach((b,i)=>{if(i%3===0)b.moisture=.05;});
  assert.equal(villageShortages(s,PROJECTS).water.level,2);
  assert.match(villageShortages(s,PROJECTS).water.text,/wilting/);
  for(const b of beds)b.irrigation=false;
  assert(villageShortages(s,PROJECTS).water.level<2,'rain-fed beds ask for no water');
}
{ // A thirsty field does not keep everybody carrying water while the well stands unbuilt.
  const {s}=village({buildings:['camp-kitchen'],food:{food:40}});
  const {beds}=field(s,'greens');
  for(const b of beds)Object.assign(b,{stage:'growing',moisture:.1});
  const well=addSite(s,'groundwater-well',{built:false,index:4});
  advanceUntil(s,()=>s.people.some(r=>r.job===well.id),{seconds:DAY,message:'somebody starts on the well'});
  advance(s,{seconds:2*DAY});
  assert(well.delivered>0,'the well gets its materials');
  assert(s.operations.some(o=>o.water&&o.water.to!==0),'the others go on watering');
  assert(!beds.every(b=>b.stage==='failed'));
  assert.equal(restoreWithReason(save(s)).error??null,null);
}
{ // Falling savings are news weeks before they are gone.
  const pace=o=>savingsLast(weekAhead(o,PROJECTS,PROCESSES,MATERIALS)),funds=o=>villageAlerts(o).find(a=>a.id==='funds');
  const rich=village({onePurse:true,buildings:['camp-kitchen'],money:10000}).s;assert(pace(rich)>30&&pace(rich)<200);assert(!funds(rich));
  const poor=village({onePurse:true,buildings:['camp-kitchen'],money:2000,zero:true}).s;villageAlerts(poor);const text=save(poor);
  assert(pace(poor)>7&&pace(poor)<=21);assert.equal(funds(poor).title,'Savings are running out');
  assert.equal(save(poor),text,'reading the outlook changes nothing');
  const paid=village({onePurse:true,buildings:['camp-kitchen'],money:2000}).s;paid.people.slice(0,3).forEach(r=>setShift(paid,r,8));
  assert.equal(pace(paid),Infinity);assert(!funds(paid));
}
console.log('PASS paid days when broke, harvests picked and counted before shopping, water for wilting crops, early savings warning');
