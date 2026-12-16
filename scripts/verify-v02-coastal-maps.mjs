import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {DEFAULT_SETTINGS,OPTIONS,applySettings,registerWorld} from '../web/v02/weekend/world-settings.js';
import {PROJECTS,campLocation,footprint,save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {ECOVILLAGES,createEcovillage} from '../web/v02/weekend/ecovillages.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {campSiteCells} from '../web/v02/weekend/camp.js';
import {CELL_MIN,CELL_MAX} from '../web/v02/weekend/map-size.js';
import {BEACH,coastAt,isCoastal,shoreZ} from '../web/v02/weekend/coast-layout.js';
import {riverCenter,riverBankAt} from '../web/v02/weekend/river-layout.js';

assert.deepEqual(new Set(OPTIONS.coast),new Set(['ocean','inland']));
const layout = s => s.projects.map(p => [p.id,p.key,p.x,p.z,p.rotation].join(','));
let maps = 0;
function check(s,coast){
  const seed = s.landSeed, coastal = coast === 'ocean';
  assert.equal(isCoastal(seed),coastal);
  for(const {x,z} of campSiteCells(campLocation(s)))assert(!coastAt(x,z,BEACH,seed),'tents and apron stay dry');
  if(coastal)for(const pad of s.terrainPads)for(let x=pad.left;x<=pad.right;x++)
    assert(pad.bottom < shoreZ(x,seed)-BEACH,'foundation on beach');
  ensureNaturalLand(s,PROJECTS);
  const banks = new Set();
  for(const p of s.projects){
    const [w,d] = footprint(p);
    assert(p.x>=CELL_MIN && p.z>=CELL_MIN && p.x+w<=CELL_MAX && p.z+d<=CELL_MAX,p.key+' outside map');
    if(p.key==='wild-shellfish'){
      const x=p.x+(w-1)/2;
      assert(p.natural && coastAt(x,p.z,BEACH,seed) && !coastAt(x,p.z,0,seed),'bed on shore');
      assert(!riverBankAt(x,p.z,0,seed),'bed clear of estuary');
      banks.add(Math.sign((x-32)*2-riverCenter((p.z-32)*2,seed)));
    }else{
      // The southern edge of each column is the closest it comes to water.
      for(let x=p.x;x<p.x+w;x++)assert(!coastAt(x,p.z+d-1,BEACH,seed),p.key+' on beach');
    }
  }
  assert.deepEqual(banks,new Set(coastal?[-1,1]:[]),'beds on both sides of the mouth and none inland');
  for(const key of ['supply-2','supply-3'])assert.equal(s.projects.filter(p=>p.key===key).length,4,key);

  // Force restore to re-register the saved terrain even when a different
  // map was previewed with this same seed.
  registerWorld(seed,{...DEFAULT_SETTINGS,coast:coastal?'inland':'ocean'});
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  assert.equal(isCoastal(seed),coastal);
  assert.deepEqual(state.worldSettings,s.worldSettings);
  ensureNaturalLand(state,PROJECTS);
  assert.deepEqual(layout(state),layout(s),'reloading preserves sites and natural resources');
  maps++;
}

for(const coast of OPTIONS.coast)for(const mode of ['story','sandbox']){
  for(const biome of OPTIONS.biome)for(const [i,seed] of [1,17,4294967295].entries()){
    const settings={...DEFAULT_SETTINGS,coast,biome,water:OPTIONS.water[i],resources:OPTIONS.resources[i]};
    registerWorld(seed,settings);
    const {s}=village({seed,sandbox:mode==='sandbox',camp:['entrance','clearing','shade'][i]});
    check(applySettings(s,settings),coast);
  }
  for(const preset of ECOVILLAGES)check(createEcovillage(preset,mode,coast),coast);
}

const {s:legacy}=village({seed:17});
applySettings(legacy,DEFAULT_SETTINGS);
delete legacy.worldSettings.coast;
check(legacy,'inland');
legacy.worldSettings.coast='invalid';
assert.equal(restoreWithReason(save(legacy)).reason,'world settings');
console.log('PASS',maps,'coastal, inland and legacy maps, both modes, three biomes, presets and reloads');
