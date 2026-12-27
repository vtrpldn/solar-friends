import assert from 'node:assert/strict';
import {village, addSite, HOUR, advanceUntil} from './fixtures.mjs';
import {PROJECTS, save, restore, placementError, queueProduction, queueWater, nearestRiverAccess} from '../web/v02/weekend/simulation.js';
import {DEFAULT_SETTINGS, applySettings} from '../web/v02/weekend/world-settings.js';
import {coastAt, seaIntake} from '../web/v02/weekend/coast-layout.js';
import {riverBankAt} from '../web/v02/weekend/river-layout.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {infrastructureStep} from '../web/v02/weekend/infrastructure.js';

const ocean = {...DEFAULT_SETTINGS, coast:'ocean'};
const near = (actual, expected) => assert(Math.abs(actual-expected)<1e-6, `${actual} ≈ ${expected}`);
const {s} = village({seed:42, camp:'shade', materials:{pumps:1, plumbing:2, electrical:1}});
applySettings(s, ocean);

// The same pump is in reach of both the sea and the brackish river mouth.
const x = 13, z = 66;
assert(seaIntake(x,z,s.landSeed) && riverBankAt(x+.5,z+.5,3,s.landSeed));
assert.equal(placementError(s,'water-pump',x,z),'');
for (const key of ['groundwater-well','hydro']) assert.match(placementError(s,key,x,z), /salt/i);
const pump = addSite(s,'water-pump',{x,z});
const sys = autoConnectUtilities(s,PROJECTS), node = sys.nodes[pump.id];
infrastructureStep(s,PROJECTS,HOUR);
assert.equal(node.water[0],0,'power alone cannot make brackish water potable');
assert.equal(sys.grid.imported,0);
assert.match(queueWater(s,pump.id,0), /empty/i);

sys.grid.enabled = false;
assert.equal(queueProduction(s,pump.id,'desalination'),'');
const job = s.operations.find(o=>o.site===pump.id);
advanceUntil(s,()=>job.done,{seconds:1300,message:'resident fits the seawater filter'});
assert(job.inputsDelivered && pump.desalination);
assert.match(queueProduction(s,pump.id,'desalination'), /already installed/i);
infrastructureStep(s,PROJECTS,HOUR);
assert.equal(node.water[0],0,'filter alone cannot run the pump');

// Pipe into storage so the 12 L intake can deliver its full hourly output.
const tank = addSite(s,'water',{x:19,z:60});
autoConnectUtilities(s,PROJECTS);
sys.grid.enabled = true;
const before = sys.account.waterReceived;
const fresh = () => s.hydrology.account.riverExtracted+s.hydrology.account.groundwaterExtracted;
const dipped = fresh(); // someone may have dipped a cup in the river earlier
for (let i=0;i<60;i++) infrastructureStep(s,PROJECTS,HOUR/60);
near(sys.account.desalinated,24);
near(sys.account.waterReceived-before,24);
near(sys.grid.imported,.18);
// Residents wash and use the toilet while the filter is being fitted; the account counts that too.
const sewage = Object.values(sys.nodes).reduce((n,node)=>n+node.water[2]+node.water[3],0);
near(sys.nodes[tank.id].water[0]+sys.nodes[0].water[0]+node.water[0]+sewage,
  sys.account.waterReceived-sys.account.waterUsed-sys.account.waterLost);
assert.equal(fresh(),dipped,'the sea pump draws no fresh water');
const loaded = restore(save(s));
assert(loaded.projects.find(p=>p.id===pump.id).desalination);
infrastructureStep(loaded,PROJECTS,HOUR/60);
near(loaded.infrastructure.account.desalinated,24.4);

// A new, closer sea pump has its power lead, but must wait for the
// filter before taking over the tank's existing water pipe.
const {s:network}=village({seed:42,camp:'shade'});
applySettings(network,ocean);
const upstream=addSite(network,'water-pump',{x:13,z:32});
const coastal=addSite(network,'water-pump',{x,z});
const reservoir=addSite(network,'water',{x:19,z:60});
const supply=()=>autoConnectUtilities(network,PROJECTS).links.find(l=>l.kind==='fresh' && l.to===reservoir.id)?.from;
assert.equal(supply(),upstream.id);
assert.match(queueProduction(network,upstream.id,'desalination'),/reach of the sea/);
coastal.desalination=true;
assert.equal(supply(),coastal.id,'fitting a kit refreshes cached connections');

// This curved shoreline puts the east bank closer to salt water than the channel centre.
const {s:mouth} = village({seed:2});
applySettings(mouth,ocean);
const point = nearestRiverAccess(mouth,{x:14,z:77});
assert(point && !coastAt(point.x,point.z,18,mouth.landSeed),'drinking water comes from upstream');
console.log('PASS marine intake, filter installation, power, fresh water balance, reload and upstream access');
