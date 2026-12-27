import assert from 'node:assert/strict';
import {village,DAY,HOUR} from './fixtures.mjs';
import {tick,save,restoreWithReason,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {skipDays} from '../web/v02/weekend/time-skip.js';
import {calendar,forecast,weatherAt,weatherStep} from '../web/v02/weekend/weather.js';
import {seasonAt} from '../web/v02/weekend/biological-production.js';
import {tideAt,TIDE_PERIOD} from '../web/v02/weekend/coast-layout.js';

import {dayShiftDue,requestDayShift} from '../web/v02/weekend/outside-work.js';
import {netOpen,netWindow,tidalPower} from '../web/v02/weekend/marine.js';

function reload(s){
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  assert.equal(state.time,s.time);
  assert.deepEqual(state.weather,s.weather);
  const marine=t=>[tideAt(t),netOpen(t),netWindow(t),tidalPower(t)];
  assert.deepEqual(marine(state.time),marine(s.time));
  enableFastNavigation(state);
  return state;
}

// Stop the real Advance days loop at a whole-second batch boundary.
async function run(s,mode,seconds){
  if(mode==='play'){
    for(let i=0;i<10*seconds;i++)tick(s,.1);
    return;
  }
  const fast=mode==='fast', target=seconds*(fast?1:10);
  let now=0, steps=0;
  const result=await skipDays(s,1,{fast,exact:mode==='exact',yieldControl:async()=>{},
    now:()=>now+=13,progress:f=>steps=Math.round(f*DAY*(fast?1:10)),cancelled:()=>steps>=target});
  assert.equal(result.steps,target);
}
function readings(time,s){
  return [calendar(time).absoluteDay,forecast({...s,time})[0].day,weatherAt(s,time).hour,
    seasonAt(time),tideAt(time).low,tideAt(time).minutes];
}
// A custom step can intentionally leave the clock only a few representable
// values either side of a fixed step. Reload and both tick sizes must retain it.
for(const delta of [-(2**-40),2**-40]){
  const {s}=village({time:1998});
  tick(s,.5+delta);
  tick(s,.5);
  assert.equal(s.time,1999+delta);
  for(const dt of [.1,1]){
    const resumed=reload(s);
    for(let i=0;i<Math.round(1/dt);i++)tick(resumed,dt);
    assert.equal(resumed.time,2000+delta);
    assert.equal(reload(resumed).time,2000+delta);
  }
}

const offset=village({time:1999.875}).s;
tick(offset,.1);
assert.equal(offset.time,1999.975);
tick(offset,.025);
assert.equal(offset.time,2000);

for(const end of [2000,30*DAY-1200,121.25*DAY-1200,212.5*DAY-1200,303.75*DAY-1200,
  60*TIDE_PERIOD-2*HOUR,60*TIDE_PERIOD+2*HOUR]){
  const {s}=village({time:end-10});
  weatherStep(s);
  for(const mode of ['play','exact','paced','fast']){
    // Deliberately off the clock grid. A small real lead must survive
    // fixed steps and a save without rounding forward to the boundary.
    const early=reload(s);
    early.time-=.000001;
    await run(early,mode,10);
    const before=reload(early);
    assert(before.time<end && end-before.time<.000002);
    assert.deepEqual(readings(before.time,before),readings(end-.000001,s));

    let current=reload(s);
    const uninterrupted=reload(s);
    await run(uninterrupted,mode,10);
    await run(current,mode,9);
    assert.deepEqual(readings(current.time,current),readings(end-1,s));
    current=reload(current);
    await run(current,mode,1);
    // Stored weather represents the interval midpoint, not the endpoint.
    assert.deepEqual(current.weather,weatherAt(current,current.time-(mode==='fast'?.5:.05)));
    current=reload(current);
    const got=readings(current.time,current), expected=readings(end,s);
    assert.deepEqual(got,expected,mode+' at '+end);
    assert.equal(current.time,uninterrupted.time);
    assert.deepEqual(current.weather,uninterrupted.weather);
    await run(current,mode,1);
    assert.deepEqual(readings(current.time,current),readings(end+1,s));
  }
}

// Exercise a real booked departure on both sides of the morning window.
for(const hour of [8,11]){
  const boundary=DAY+(hour-9)*HOUR;
  for(const delta of [-.000001,0,.000001]){
    const {s}=village({time:boundary+delta});
    weatherStep(s);
    assert(requestDayShift(s,s.people[0]));
    for(const state of [s,reload(s)])
      assert.equal(dayShiftDue(state,state.people[0]),hour===8?delta>=0:delta<0);
  }
}
console.log('PASS play and exact, paced and fast advances across calendar, season and tide boundaries with reloads');
