import assert from 'node:assert/strict';
import {village, HOUR} from './fixtures.mjs';
import {PROJECTS, save, restore} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {GRID_POWER, infrastructureStep, switchBuilding} from '../web/v02/weekend/infrastructure.js';
import {batteryReserve} from '../web/v02/weekend/basic-needs.js';

const near = (actual, expected) => assert(Math.abs(actual-expected)<1e-9, `${actual} vs ${expected}`);
const stored = sys => Object.values(sys.nodes).reduce((sum,n)=>sum+n.charge,0);
// Sample a constant load and sun angle for the whole interval. Include
// switched-off batteries and energy clipped by the capacity sync.
function dispatch(s, dt=HOUR) {
  const sys = s.infrastructure;
  const balance = () => sys.account.generated + sys.grid.imported - sys.account.consumed
    - sys.account.storageLosses - sys.account.curtailed - (sys.grid.exported||0) - stored(sys);
  const before = balance();
  autoConnectUtilities(s,PROJECTS);
  infrastructureStep(s,PROJECTS,dt,sys);
  near(balance(),before);
  for (const n of Object.values(sys.nodes)) assert(n.charge>=0 && n.charge<=n.battery+1e-12);
  assert(sys.grid.importing <= GRID_POWER.capacity+1e-9);
  return sys;
}

{
  const {s,sys,sites:[farm,bank]} = village({time:3*HOUR, buildings:['solar_farm','supply-6']});
  const panel = sys.nodes[farm.id], battery = sys.nodes[bank.id];
  assert(switchBuilding(sys,bank.id));
  dispatch(s);
  near(panel.charge,2); // half its capacity in an hour
  near(battery.charge,0);
  near(sys.account.storageLosses,2/9);
  dispatch(s);
  near(panel.charge,4);
  near(sys.account.storageLosses,4/9);
  near(sys.grid.exported,7.2-4/.9); // the grid takes what the batteries can't
  near(sys.account.curtailed,0);
  dispatch(s);
  near(sys.account.storageLosses,4/9);
  near(sys.grid.exported,10.8-4/.9);
  // Capacity loss clips existing charge even with the battery offline.
  assert(switchBuilding(sys,farm.id));
  farm.batteryAgeDays=8*365;
  dispatch(s);
  near(panel.battery,3.2);
  near(panel.charge,3.2);
  near(batteryReserve(s).disconnected,3.2);
  near(sys.account.curtailed,.8);
  assert(switchBuilding(sys,bank.id));
  assert(switchBuilding(sys,farm.id));
  s.time=13*HOUR;
  dispatch(s);
  near(stored(sys),3.2);
  near(panel.charge/panel.battery,battery.charge/battery.battery);
  near(sys.grid.imported,0);
}

// One hour of stored energy for one lamp plus a fraction of the next.
// Dispatch serves complete loads, then imports only the missing fraction.
{
  const {s,sys,sites:[bank,first,second]} = village({
    grid:false,time:13*HOUR,buildings:['supply-6','streetlight','streetlight'],
  });
  sys.nodes[bank.id].charge=.02;
  dispatch(s);
  assert.equal(sys.nodes[first.id].power,1);
  assert.equal(sys.nodes[second.id].power,0);
  near(stored(sys),.005);
  near(sys.grid.imported,0);
  assert(switchBuilding(sys,bank.id));
  sys.grid.enabled=true;
  dispatch(s);
  near(sys.grid.imported,.03);
  near(stored(sys),.005);
  const loaded=restore(save(s));
  assert(loaded);
  const next=loaded.infrastructure;
  near(batteryReserve(loaded).disconnected,.005);
  assert(switchBuilding(next,bank.id));
  dispatch(loaded);
  near(next.grid.importing,.025);
  near(next.grid.imported,.055);
  near(stored(next),0);
  next.grid.enabled=false;
  dispatch(loaded);
  near(next.grid.importing,0);
  assert.equal(next.nodes[first.id].power+next.nodes[second.id].power,0);
}

// A live battery on an island can run the near lamp but cannot borrow from
// the grid. A second cut isolates the far lamp even after reconnecting camp.
{
  const {s,sys,sites:[bank,nearLamp,farLamp]} = village({seed:0,time:13*HOUR,buildings:[
    {key:'supply-6',x:32,z:23}, {key:'streetlight',x:32,z:30}, {key:'streetlight',x:32,z:38},
  ]});
  autoConnectUtilities(s,PROJECTS);
  const lineTo = (system,site) => system.links.find(l=>l.kind==='power' && l.to===site.id);
  sys.nodes[bank.id].charge=.02;
  lineTo(sys,bank).enabled=false;
  lineTo(sys,farLamp).enabled=false;
  dispatch(s);
  near(stored(sys),.005);
  assert.equal(sys.nodes[nearLamp.id].power,1);
  const loaded=restore(save(s));
  assert(loaded);
  const next=dispatch(loaded);
  assert.equal(next.nodes[nearLamp.id].power,0);
  near(next.grid.imported,0);
  near(stored(next),.005);
  lineTo(next,bank).enabled=true;
  dispatch(loaded);
  near(next.grid.imported,.01);
  assert.equal(next.nodes[farLamp.id].power,0);
  lineTo(next,farLamp).enabled=true;
  dispatch(loaded);
  near(next.grid.imported,.04);
  assert.equal(next.nodes[farLamp.id].power,1);
}

// 161 exterior loads at 25 W each exceed the village's single 4 kW meter.
// The battery can cover the excess, but the next interval must shed a load.
{
  const squares=Array.from({length:161},(_,i)=>({key:'square',x:4*(i%16),z:4*Math.floor(i/16)}));
  const {s,sys,sites:[bank,...loads]}=village({
    time:13*HOUR,buildings:[{key:'supply-6',x:66,z:42},...squares],
  });
  const count=()=>loads.filter(p=>sys.nodes[p.id].power).length;
  sys.nodes[bank.id].charge=.025/4;
  dispatch(s,HOUR/4);
  assert.equal(count(),161);
  near(sys.grid.imported,1);
  near(stored(sys),0);
  dispatch(s,HOUR/4);
  assert.equal(count(),160);
  near(sys.grid.imported,2);
  assert.equal(sys.nodes[loads.at(-1).id].power,0);
}
console.log('PASS storage conservation, wear, curtailment, reconnection, reload, shared grid limit and load priority');
