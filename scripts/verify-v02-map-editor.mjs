import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {DEFAULT_SETTINGS,OPTIONS,registerWorld,applySettings,validSettings} from '../web/v02/weekend/world-settings.js';
import {riverWidth,riverCenter,riverBankAt} from '../web/v02/weekend/river-layout.js';
import {elevationVertex} from '../web/v02/weekend/elevation.js';
import {save,restoreWithReason,PROJECTS} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
const seed=411;
for(const biome of OPTIONS.biome){
  const settings={...DEFAULT_SETTINGS,biome,form:'ridges',slope:85,forest:0,channel:70,sculpt:[]};
  registerWorld(seed,settings);
  const width=riverWidth(0,seed),h=elevationVertex(62,50,seed);
  settings.sculpt=[[62,50,1],[-92,0,2],[-92,0,3]];
  registerWorld(seed,settings);
  assert.equal(riverCenter(0,seed),-92);
  assert(Math.abs(riverWidth(0,seed)-width-12)<1e-8);
  assert(riverBankAt(-14,32,0,seed));
  assert(elevationVertex(62,50,seed)>h);
  const {s}=village({seed,camp:'clearing'});
  applySettings(s,settings);
  ensureNaturalLand(s,PROJECTS);
  assert(!s.projects.some(p=>p.natural&&PROJECTS[p.key].kind==='wild-tree'));
  const height=elevationVertex(62,50,seed);
  registerWorld(seed,{...DEFAULT_SETTINGS,biome,slope:0});
  assert.equal(elevationVertex(62,50,seed),0);
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  assert.deepEqual(state.worldSettings,settings);
  assert.equal(elevationVertex(62,50,seed),height);
  assert.equal(riverCenter(0,seed),-92);
}
const raster=value=>({...DEFAULT_SETTINGS,heightmap:value.repeat(129*129)});
registerWorld(seed,raster('00'));
const low=elevationVertex(60,40,seed);
registerWorld(seed,raster('ff'));
assert(elevationVertex(60,40,seed)>low+2);
for(const bad of [raster('xy'),{heightmap:'ff'},{forest:-1},{slope:101},{channel:1.1},{sculpt:[[14,2,0]]},{form:'bogus'}])
  assert(!validSettings({...DEFAULT_SETTINGS,...bad}));
console.log('PASS authored rivers, pools, slopes, canopy, climate choices and restored terrain');
