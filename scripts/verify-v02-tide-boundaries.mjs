import assert from 'node:assert/strict';
import {village,HOUR} from './fixtures.mjs';
import {tideAt,TIDE_PERIOD} from '../web/v02/weekend/coast-layout.js';
import {netOpen,netWindow} from '../web/v02/weekend/marine.js';
import {save,restoreWithReason} from '../web/v02/weekend/simulation.js';

const crossing=Math.acos(1-2*.76)*TIDE_PERIOD/(2*Math.PI);
for(let n=1;n<=710;n++){
  const trough=n*TIDE_PERIOD, start=trough-2*HOUR, end=trough+2*HOUR;
  const opens=(n-1)*TIDE_PERIOD+crossing, closes=trough-crossing;
  assert(!netOpen(opens-.001) && netOpen(opens) && netOpen(opens+.001));
  assert(netOpen(closes-.001) && netOpen(closes) && !netOpen(closes+.001));
  assert.equal(netWindow(opens),'Net fishing closes in 4h 3m');
  assert.equal(netWindow(closes),'Net fishing closes in 0h 0m');
  for(const [time,low,minutes] of [
    [start-.001,false,1],[start,true,240],[trough,true,120],
    [end,true,0],[end+.001,false,504]
  ]){
    const tide=tideAt(time);
    assert.deepEqual([tide.low,tide.minutes],[low,minutes],String(time));
  }
}
const {s}=village({time:2*TIDE_PERIOD-2*HOUR});
const {state,reason}=restoreWithReason(save(s));
assert(state,reason);
assert.deepEqual(tideAt(state.time),tideAt(s.time));
console.log('PASS inclusive low tide windows and countdowns over a year and reload');
