import assert from 'node:assert/strict';
import {village,DAY} from './fixtures.mjs';
import {tick,save,restore,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {calendar} from '../web/v02/weekend/weather.js';
import {skipDays} from '../web/v02/weekend/time-skip.js';

const ids=s=>s.nature.visits.map(v=>v.id);
const reload=s=>{
 const loaded=restore(save(s));
 assert.deepEqual(loaded?.nature,s.nature);
 enableFastNavigation(loaded);
 return loaded;
};

// Include the last representable instant before each boundary. A clock
// label can already round to the next minute, but the survey must wait.
for(const slot of [5,15,27]){
 const end=slot*DAY/24;
 const previous=new Float64Array([end]);
 new BigUint64Array(previous.buffer)[0]--;
 for(const start of [previous[0],end-.000001,end-.125]){
  const {s}=village({seed:3,time:start-.125});
  tick(s,.125);
  assert.equal(s.time,start);
  const early=reload(s);
  assert.equal(early.nature.slot,slot-1);
  tick(early,end-start);
  assert.equal(early.time,end);
  const exact=reload(early);
  assert.equal(exact.nature.slot,slot);
  tick(exact,.025);
  assert.deepEqual(exact.nature,early.nature);
 }
}

// Advance from 12:00 to 12:00. Each survey counts once, including the
// last one when the recap pauses the village exactly on the hour.
{
 const {s}=village({seed:3,time:399});
 tick(s,1);
 const counts={},slots=[];
 function observe(){
  if(slots.at(-1)===s.nature.slot)return;
  slots.push(s.nature.slot);
  for(const id of ids(s))counts[id]=(counts[id]||0)+1;
 }
 let now=0;
 await skipDays(s,1,{fast:true,yieldControl:async()=>{},now:()=>now+=13,progress:observe});
 assert.equal(calendar(s.time).hour,12);
 const loaded=reload(s);
 console.log('Noon to noon',s.time,slots.length,'surveys, last slot',loaded.nature.slot);
 assert.deepEqual(slots,Array.from({length:25},(_,i)=>i+3));
 assert.deepEqual(Object.fromEntries(Object.entries(s.nature.records).map(([id,r])=>[id,r.count])),counts);
 tick(loaded,.1);
 assert.deepEqual(loaded.nature,s.nature);
}

// A departing firefly remains a historical observation across midnight.
{
 const {s}=village({seed:3,time:1998});
 tick(s,1);
 const firefly=structuredClone(s.nature.records.firefly);
 assert(ids(s).includes('firefly'));
 tick(s,1);
 assert.equal(calendar(s.time).hour,0);
 assert.equal(s.nature.slot,15);
 assert.deepEqual(s.nature.history.map(h=>h.day),[0,1]);
 const loaded=reload(s);
 assert(!ids(loaded).includes('firefly'));
 assert.deepEqual(loaded.nature.records.firefly,firefly);
}
console.log('PASS survey boundaries, historical records and Advance days reload');
