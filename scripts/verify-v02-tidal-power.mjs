import assert from 'node:assert/strict';
import {serviceFactor} from '../web/v02/weekend/asset-upkeep.js';
import {village, addSite, HOUR} from './fixtures.mjs';
import {PROJECTS, save, restore, placementError} from '../web/v02/weekend/simulation.js';
import {DEFAULT_SETTINGS, applySettings} from '../web/v02/weekend/world-settings.js';
import {weatherStep} from '../web/v02/weekend/weather.js';
import {riverPower,riverHead,riverPowerPreview} from '../web/v02/weekend/river-power.js';
import {isTidalGenerator} from '../web/v02/weekend/marine.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {infrastructureStep, switchBuilding} from '../web/v02/weekend/infrastructure.js';

const near = (value,expected) => assert(Math.abs(value-expected)<1e-8, `${value} versus ${expected}`);
const {s} = village({seed:42,grid:false});
applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:15});
assert.equal(placementError(s,'hydro',27,66),'');
const turbine = addSite(s,'hydro',{x:27,z:66});
assert(isTidalGenerator(s,turbine));
assert.match(placementError(s,'hydro',32,66), /16 m between tidal generators/);
assert.equal(placementError(s,'water-pump',46,70),'');
const pump = addSite(s,'water-pump',{x:46,z:70});
pump.desalination = true;
const sys = autoConnectUtilities(s,PROJECTS), rotor = sys.nodes[turbine.id];
const water = () => sys.nodes[pump.id].water[0];
const sample = (hour,kw) => {
  s.time = hour * HOUR;
  infrastructureStep(s,PROJECTS,HOUR/4);
  near(rotor.generation,kw);
};

// Off grid at low slack. At peak flood, run the pump and store surplus.
sample(0,0);
near(water(),0);
sample(3.1,1.2);
near(water(),6);
near(rotor.charge,(1.2-.18)*.25*.9);
const charged = rotor.charge;
sample(6.2,0);
near(water(),12);
near(rotor.charge,charged-.18*.25);
sample(9.3,1.2);
near(sys.account.generated,.6);
near(sys.account.generated,sys.account.consumed + rotor.charge + sys.account.storageLosses);
assert.equal(sys.grid.imported,0);
assert.equal(s.hydrology.account.riverExtracted+s.hydrology.account.groundwaterExtracted,0);

const saved = restore(save(s));
infrastructureStep(saved,PROJECTS,HOUR/4);
near(saved.infrastructure.nodes[turbine.id].generation,1.2);
assert(switchBuilding(sys,turbine.id));
sample(9.3,0);
assert(switchBuilding(sys,turbine.id));
turbine.condition = 20;
sample(9.3,1.2*serviceFactor(turbine));
assert(serviceFactor(turbine)<.5,'a badly worn turbine makes less than half');

// On the same map, the original river turbine still responds to discharge.
assert.equal(placementError(s,'hydro',9,34),'');
const river = addSite(s,'hydro',{x:9,z:34});
assert(!isTidalGenerator(s,river));
autoConnectUtilities(s,PROJECTS);
sample(12.4,0);
const kw = sys.nodes[river.id].generation;
assert(kw>0);
// The river uses the local valley drop and stream discharge. A tidal
// generator on this map cannot take a share of the river intake.
const discharge=Math.min(.065,.02*s.hydrology.flowLitersPerDay/8000);
near(kw,9.81*riverHead(s,river)*.65*discharge);
console.log('PASS ebb, flood, slack, coast spacing, off-grid desalination, battery balance, wear, reload and separate river generation');

// Two different drops in a shared stretch. Moving the preview excludes
// the generator being moved and does not create a hydrology ledger.
{
  const {s}=village({grid:false});
  applySettings(s,DEFAULT_SETTINGS);
  const a={x:8,z:16}, b={x:8,z:20};
  const before=save(s);
  const forecast=riverPowerPreview(s,b);
  assert.match(forecast,/W now .*kWh\/day by season/);
  assert.equal(save(s),before);
  assert.equal(placementError(s,'hydro',a.x,a.z),'');
  const first=addSite(s,'hydro',a);
  const sys=autoConnectUtilities(s,PROJECTS);
  assert.match(riverPowerPreview(s,b),/2 share flow/);
  assert.equal(riverPowerPreview(s,b,first.id),forecast);
  assert.equal(placementError(s,'hydro',b.x,b.z),'');
  const second=addSite(s,'hydro',b);
  autoConnectUtilities(s,PROJECTS);
  const ga=sys.nodes[first.id], gb=sys.nodes[second.id];
  const sample=()=>infrastructureStep(s,PROJECTS,HOUR/4);
  sample();
  assert(riverHead(s,a)<riverHead(s,b),'higher valley side on this bank at the second intake');
  assert(ga.generation>0 && gb.generation>ga.generation);
  const shared=ga.generation/s.hydrology.flowLitersPerDay;
  const previewWatts=()=>Number(riverPowerPreview(s,a,first.id).match(/(\d+) W now/)[1]);
  assert.equal(previewWatts(),Math.round(ga.generation*1000));
  ga.serviceFactor=.5;
  assert.equal(previewWatts(),Math.round(ga.generation*500));
  ga.serviceFactor=1;
  assert(switchBuilding(sys,second.id));
  sample();
  near(gb.generation,0);
  near(ga.generation/s.hydrology.flowLitersPerDay,shared*2);
  weatherStep(s);
  const loaded=restore(save(s));
  infrastructureStep(loaded,PROJECTS,HOUR/4);
  sample();
  near(loaded.infrastructure.nodes[first.id].generation,ga.generation);
  s.hydrology.flowLitersPerDay=0;
  near(riverPower(s,ga,[ga,gb]),0);
  s.hydrology.flowLitersPerDay=8000;
  const solo=riverPower(s,ga,[ga,gb]);
  assert(solo>.08 && solo<.45,'supports a fridge, falls short of a loaded workshop');
  gb.enabled=true;
  gb.z=ga.z+8;
  near(riverPower(s,ga,[ga,gb]),solo);
  s.hydrology.flowLitersPerDay=1e9;
  assert(riverPower(s,ga,[ga,gb])<=2.34);
}
console.log('PASS river site estimates, shared intakes, output limits and reload');
