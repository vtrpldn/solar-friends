import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {ensureHydrology,extractWater} from '../web/v02/weekend/hydrology.js';
import {infrastructureStep,POWER_LOAD,useWater,validInfrastructure} from '../web/v02/weekend/infrastructure.js';

const near = (value, expected) => assert(Math.abs(value-expected) < 1e-9, value+' versus '+expected);
{
  const {s, sites:[pump, other, dry, wet]} = village({seed:0, buildings:[
    {key:'water-pump',x:48,z:52},{key:'water-pump',x:52,z:52},
    {key:'groundwater-well',x:49,z:52},{key:'groundwater-well',x:50,z:54},
  ]});
  const sys = autoConnectUtilities(s,PROJECTS);
  const step = () => infrastructureStep(s,PROJECTS,1,sys);
  const groundwater = ensureHydrology(s).groundwater;
  extractWater(s,'groundwater',groundwater);
  const first=sys.nodes[pump.id], second=sys.nodes[other.id], source=sys.nodes[wet.id];
  source.water[0]=6;
  sys.account.waterReceived+=6;
  sys.grid.enabled=false;
  step();
  assert.equal(source.water[0],6,'no withdrawal until power is available');
  sys.grid.enabled=true;
  step();
  assert.equal(sys.nodes[dry.id].water[0],0);
  near(first.water[0],4.5);
  near(second.water[0],1.5);
  near(source.water[0],0);
  near(sys.grid.imported,POWER_LOAD['water-pump']*6/600);
  near(sys.account.consumed,sys.grid.imported);
  step();
  assert.equal(sys.grid.importing,0,'dry wells do not run the pumps');
  source.water[0]=8;
  sys.account.waterReceived+=8;
  for(let i=0;i<3;i++)step();
  near(first.water[0]+second.water[0]+source.water[0]+sys.nodes[0].water[0],sys.account.waterReceived);
  near(sys.grid.imported,POWER_LOAD['water-pump']*14/600);
  assert(validInfrastructure(s));
}
{
  const {s,sites:[pump,panel]} = village({seed:0, buildings:[
    {key:'water-pump',x:50,z:50}, {key:'solar_farm',x:45,z:50}, {key:'groundwater-well',x:48,z:50},
  ]});
  const sys=autoConnectUtilities(s,PROJECTS);
  sys.nodes[pump.id].water[0]=11.97;
  infrastructureStep(s,PROJECTS,1,sys);
  near(sys.nodes[pump.id].water[0],12);
  near(sys.account.consumed,POWER_LOAD['water-pump']*.03/600);
  assert(sys.nodes[panel.id].charge>0);
  assert.equal(sys.grid.imported,0,'local power takes priority even during partial pump cycles');
}
{
  const {s,sites:[home,toilet]} = village({seed:0,buildings:['house','eco_toilet']});
  const sys=autoConnectUtilities(s,PROJECTS);
  const step=()=>infrastructureStep(s,PROJECTS,1,sys);
  sys.nodes[toilet.id].water[3]=sys.nodes[toilet.id].capacity[3];
  step();
  assert.equal(sys.sanitationBlocked,false,'a home toilet is still available');
  sys.nodes[home.id].water[3]=sys.nodes[home.id].capacity[3];
  step();
  assert.equal(sys.sanitationBlocked,true);
  sys.nodes[home.id].water[0]=1-1e-10;
  assert(useWater(s,home.id,1));
  assert(validInfrastructure(s),'rounding must not leave a negative tank');
}
console.log('PASS shared well dispatch, pump duty, energy priorities, sanitation availability and tank rounding');
