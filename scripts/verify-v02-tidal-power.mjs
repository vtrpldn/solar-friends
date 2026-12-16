import assert from 'node:assert/strict';
import {village, addSite, HOUR} from './fixtures.mjs';
import {PROJECTS, save, restore, placementError} from '../web/v02/weekend/simulation.js';
import {DEFAULT_SETTINGS, applySettings} from '../web/v02/weekend/world-settings.js';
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
sample(9.3,.6);

// On the same map, the original river turbine still responds to discharge.
assert.equal(placementError(s,'hydro',9,34),'');
const river = addSite(s,'hydro',{x:9,z:34});
assert(!isTidalGenerator(s,river));
autoConnectUtilities(s,PROJECTS);
sample(12.4,0);
const kw = sys.nodes[river.id].generation;
assert(kw>0);
near(kw,Math.min(2.34,s.hydrology.flowLitersPerDay*9.81*5*.65/86400000));
console.log('PASS ebb, flood, slack, coast spacing, off-grid desalination, battery balance, wear, reload and separate river generation');
