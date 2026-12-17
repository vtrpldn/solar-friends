import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {footfallSquare} from '../web/v02/weekend/footfall.js';
import {route,PROJECTS,walkSegmentClear} from '../web/v02/weekend/simulation.js';

for(const fast of [true,false])for(const vertical of [true,false]){
  const point=(along,offset)=>vertical?{x:50+offset,z:49+along}:{x:49+along,z:50+offset};
  const buildings=Array.from({length:21},(_,i)=>({key:'road',...point(i,0),built:false}));
  const {s}=village({sandbox:true,fast,buildings});
  s.footfall={day:0,squares:{}};
  for(let i=0;i<=20;i++){
    const {x,z}=point(i,1);
    s.footfall.squares[footfallSquare(x,z)]=300;
  }
  const start=point(0,1),end=point(20,1);
  assert.deepEqual(route(s,start,end),[end],'plans do not attract walkers');
  for(const p of s.projects)if(p.key==='road')p.work=PROJECTS.road.work;
  for(const length of [6,20]){
    for(const [from,to] of [[start,point(length,1)],[point(length,1),start]]){
      const path=route(s,from,to);
      let previous=from,paved=0;
      for(const step of path){
        assert(walkSegmentClear(s,previous,step));
        const cross=vertical?'x':'z';
        if(previous[cross]===50&&step[cross]===50)paved+=Math.hypot(step.x-previous.x,step.z-previous.z);
        previous=step;
      }
      assert(paved>=length-2,'walk along the paving beside the worn trail');
      assert.deepEqual(previous,to);
    }
  }
  assert.deepEqual(route(s,start,point(3,1)),[point(3,1)],'a short errand stays direct');
  assert.deepEqual(route(s,point(0,5),point(8,5)),[point(8,5)],'skip a distant road');
}
console.log('PASS parallel roads, trail smoothing, short trips, long detours and paving completion');
