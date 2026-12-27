import assert from 'node:assert/strict';
import {village,DAY} from './fixtures.mjs';
import {calendar,weatherAt,weatherStep,forecast} from '../web/v02/weekend/weather.js';
import {seasonAt} from '../web/v02/weekend/biological-production.js';
import {save,restoreWithReason} from '../web/v02/weekend/simulation.js';

const {s}=village();
const midnight=d=>d*DAY-1200; // Day 1 starts in play at 09:00.
for(let d=1;d<=365;d++){
  s.time=midnight(d);
  assert.deepEqual(forecast(s).map(f=>f.day),[d+1,d+2,d+3]);
  assert.equal(calendar(s.time).hour,0);
  assert.equal(weatherAt(s).hour,24*d);
  assert.equal(forecast({...s,time:s.time-.001})[0].day,d);
  for(let h=0;h<24;h++){
    const time=s.time+h*DAY/24;
    assert.equal(weatherAt(s,time).hour,24*d+h);
    assert.equal(weatherAt(s,time).rainMmPerHour,weatherAt(s,time+1).rainMmPerHour);
  }
}
for(const d of [5,30,61,67,365]){
  s.time=midnight(d)-.125;
  weatherStep(s);
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  assert.deepEqual(state.weather,s.weather);
  for(const current of [s,state]){
    current.time+=.125;
    weatherStep(current);
  }
  assert.deepEqual(state.weather,s.weather);
  assert.deepEqual(forecast(state),forecast(s));
  assert.equal(seasonAt(state.time),seasonAt(s.time));
  if(d===30){
    assert.equal(seasonAt(s.time-.125),'Spring');
    assert.equal(seasonAt(s.time),'Summer');
  }
}
console.log('PASS weather hours, midnight forecasts and season rollover across reload');
