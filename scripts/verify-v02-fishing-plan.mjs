import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {PROJECTS,PROCESSES,setBuildingTarget,residentWorkPlan,save,restoreWithReason,saleReserves} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {TIDE_PERIOD} from '../web/v02/weekend/coast-layout.js';
import {pierRow,netOpen,netOpensIn,fishStock} from '../web/v02/weekend/marine.js';
import {pickCatch,fitForTrip,napForTide,NET_LEAD} from '../web/v02/weekend/fishing-plan.js';

function shore(food){
  const {s}=village({seed:17,camp:'shade',emergencyFood:false,food:{food}});
  applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
  ensureNaturalLand(s,PROJECTS);
  const p={id:s.nextId++,key:'fishing-pier',x:30,z:pierRow(30,s.landSeed),rotation:0,work:PROJECTS['fishing-pier'].work,delivered:0};
  s.projects.push(p);
  return {s,p};
}
// Opening times agree with the net's own window, to the second.
for(let t=0;t<2*TIDE_PERIOD;t+=97){
  const wait=netOpensIn(t);
  assert.equal(wait===0,netOpen(t));
  if(wait){assert(netOpen(t+wait+.001));assert(!netOpen(t+wait-.5));}
}
// Residents take the net when the tide is in or nearly in, and there are fish for it.
{
  const {s}=shore(0);
  s.time=Math.ceil(s.time/TIDE_PERIOD)*TIDE_PERIOD;
  assert.equal(pickCatch(s),'line_fish');
  s.time+=netOpensIn(s.time)-NET_LEAD+1;
  assert.equal(pickCatch(s),'tide_net');
  s.fishery={kg:3,at:s.time};
  assert.equal(pickCatch(s),'line_fish');
}
// A standing target sends the net out again on every tide until it is met.
{
  const {s,p}=shore(0);
  s.foodReserveDays=0;
  assert.equal(setBuildingTarget(s,p.id,{recipe:'tide_net',target:15}),'');
  assert.equal(saleReserves(s).food,15,'the target is kept from sale');
  let trips=0,last,launches=0,empty=0,stages=[];
  advance(s,{seconds:6*DAY,dt:.5,until:()=>{
    const op=s.operations?.findLast(o=>o.recipe==='tide_net');
    if(op&&op.id!==last){last=op.id;trips++;}
    for(const [i,r] of s.people.entries()){
      const stage=r.canoe&&!r.canoe.leisure?r.canoe.stage:undefined;
      if(stage==='board'&&stages[i]!=='board')launches++;
      if(stage==='haul'&&stages[i]!=='haul'&&!r.canoe.caught)empty++;
      stages[i]=stage;
    }
    return trips>=4;
  }});
  assert(trips>=4,'the net goes out again without an order, got '+trips);
  assert(empty<=launches/4,`${empty} of ${launches} crews came home empty`);
  assert(!s.operations.some(o=>o.recipe==='line_fish'));
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  assert.deepEqual(state.projects.find(q=>q.id===p.id).replenish,p.replenish);
}
// Fishing stops at the target, at food nobody could eat in time, and for tired stocks.
{
  const {s,p}=shore(5);
  setBuildingTarget(s,p.id,{recipe:'tide_net',target:15});
  assert.match(residentWorkPlan(s,p).reason,/met/);
  p.replenish.target=1000;
  s.operations=[];
  assert.equal(residentWorkPlan(s,p).recipe,'tide_net');
  const fresh=shore(80);
  setBuildingTarget(fresh.s,fresh.p.id,{recipe:'tide_net',target:1000});
  assert.match(residentWorkPlan(fresh.s,fresh.p).reason,/spoils/);
  s.fishery={kg:0,at:s.time};
  assert.equal(fishStock(s).available,0);
  assert.match(residentWorkPlan(s,p).reason,/recover/);
}
// With the tide coming in and everyone worn out, one resident naps to be ready for it.
{
  const {s}=shore(0);
  s.time=Math.ceil(s.time/TIDE_PERIOD)*TIDE_PERIOD;
  const op={id:9999,recipe:'tide_net',work:0};
  s.operations=[op];
  s.people.forEach((r,i)=>{r.energy=36+i;r.action='idle';r.job=r.operation=null;});
  const nappers=()=>s.people.filter(r=>napForTide(s,r));
  assert.equal(nappers().length,0,'too early to rest');
  s.time+=netOpensIn(s.time)-NET_LEAD+1;
  const freshest=s.people.at(-1);
  assert.deepEqual(nappers(),[freshest]);
  freshest.action='rest';
  assert.equal(nappers().length,0,'one crew is enough');
  freshest.action='idle';freshest.energy=80;
  assert(fitForTrip(freshest,op));
  assert.equal(nappers().length,0);
}
console.log('PASS high-tide nets on standing orders and by default, without overfishing or spoilage');
