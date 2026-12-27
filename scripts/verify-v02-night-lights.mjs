import assert from 'node:assert/strict';
import {village,HOUR} from './fixtures.mjs';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {sunlightAt} from '../web/v02/weekend/sunlight.js';
import {infrastructureStep, POWER_LOAD, PORCH_KW, switchBuilding, exteriorOnly} from '../web/v02/weekend/infrastructure.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {createAsset,compactModel,disposeModel} from '../web/v02/library/catalog.js';
import * as THREE from 'three';
import {MAP_HALF} from '../web/v02/weekend/map-size.js';
import {lampGlints,updateGroundLights,useGroundLights} from '../web/v02/weekend/ground-lights.js';
import {prepareHouseLighting,updateHouseLighting,selectBuildingLights,skipDarkLamps} from '../web/v02/weekend/house-lighting.js';

const kinds=new Set();
for(const [key,def] of Object.entries(PROJECTS)){
  if(!POWER_LOAD[def.kind] || def.kind==='water-pump')continue;
  const root=compactModel(createAsset(def.asset));
  const lights=prepareHouseLighting(root);
  assert(lights.sources.length && lights.panes.length,key+' has a physical source');
  for(const {spill} of lights.sources){
    assert(lights.panes.some(p=>(p.fixture||p.porch||p.lamp) && p.center.distanceTo(spill)<.6),
      key+' casts light from a mounted bulb');
  }
  kinds.add(def.kind);
  disposeModel(root);
}
for(const kind of ['reading-room','community-hall','dance-courtyard','domino-pavilion','music-gazebo','painting-garden']){
  assert(kinds.has(kind),kind+' is connected to the power network');
}

// Eight lamps hang over every pixel of the village, and by day none is lit. Each one must be
// skipped when it is off or out of reach, or the whole scene pays for all eight at noon.
const lampLoop=THREE.ShaderChunk.lights_fragment_begin.match(/PointLight pointLight;[\s\S]*?#pragma unroll_loop_end/)[0];
assert.match(lampLoop,/pointLights\[ i \];\s*if \( pointLight\.color != vec3\( 0\.0 \) \) \{\s*getPointLightInfo\(/,'an unlit lamp is skipped');
assert.match(lampLoop,/if \( directLight\.visible \) RE_Direct\(/,'a lamp out of reach is skipped');
assert.throws(()=>skipDarkLamps('void main() {}'),/point light shading has changed/,'a Three.js update cannot silently undo this');

const {s,sites:[home,streetSite,hall,library,kitchen,shop]}=village({buildings:['house','streetlight','community-hall','reading-room','kitchen','workshop']});
const sys=autoConnectUtilities(s,PROJECTS);
const nodes=Object.values(sys.nodes).filter(n=>n.id>0);
const hour=h=>{
  s.time=(h+24-9)*HOUR;
  infrastructureStep(s,PROJECTS,.1,sys);
  return sunlightAt(s.time).lamps;
};
for(const h of [7,9,12,16,17]){
  assert.equal(hour(h),0);
  assert(nodes.every(n=>!n.demand),'lights off in daylight');
}
const twilight=hour(17.75);
assert(twilight>0 && twilight<1);
assert(Math.abs(hour(6.25)-twilight)<1e-10);
assert.equal(hour(22),1);
const load=site=>sys.nodes[site.id].lightKW;
assert.equal(load(streetSite),POWER_LOAD.streetlight);
assert.equal(load(home),PORCH_KW);
assert(exteriorOnly(sys.nodes[shop.id]));
assert.deepEqual([load(library),load(hall),load(kitchen)],[0,0,0]);
sys.grid.enabled=false;
hour(23);
assert(nodes.filter(n=>n.demand).every(n=>!n.power),'no free light during a blackout');
sys.grid.enabled=true;
const [a,b,c,d,e]=s.people;
a.home=b.home=home.id;
Object.assign(a,{restSite:home.id,tentPhase:'inside',sleepUntil:s.time+1000});
Object.assign(c,{action:'relax',downtime:{site:library.id,arrived:false}});
d.needTask={site:hall.id,elapsed:0};
s.operations=[{id:1,site:kitchen.id,phase:'process',status:'Working'}];
Object.assign(e,{operation:1,action:'carry'});
hour(23);
assert.equal(load(home),PORCH_KW,'an absent housemate is not using the room');
assert.deepEqual([load(library),load(hall),load(kitchen)],[0,0,0],'travelling');
Object.assign(b,{restSite:home.id,tentPhase:'enter'});
c.downtime.arrived=true;
d.needTask.elapsed=1;
e.action='produce';
hour(23);
for(const site of [home,library,hall,kitchen])assert.equal(load(site),POWER_LOAD[sys.nodes[site.id].kind]);
assert.equal(sys.nodes[kitchen.id].demand,.45+POWER_LOAD.kitchen);
Object.assign(b,{tentPhase:'inside',sleepUntil:s.time+1000});
c.downtime=null;
d.needTask=null;
e.action='idle';
sys.nodes[kitchen.id].coldStorage=true;
hour(23);
assert.equal(load(home),PORCH_KW);
assert.deepEqual([load(library),load(hall),load(kitchen)],[0,0,0]);
assert(sys.nodes[kitchen.id].demand>0,'refrigeration still runs');
c.handling={site:shop.id};
hour(23);
assert.equal(load(shop),POWER_LOAD.workshop);
delete c.handling;
hour(23);
assert(exteriorOnly(sys.nodes[shop.id]));
switchBuilding(sys,home.id);
hour(23);
assert.equal(sys.nodes[home.id].demand,0);
assert.equal(sys.nodes[home.id].power,0);
console.log('PASS nighttime fixtures, twilight, community power, outages and sleeping households');

// The light map must survive camera changes and twilight without another
// upload. Rotation, moving the lamp, or losing power should remove old spill.
const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,
  fragmentShader:THREE.ShaderLib.standard.fragmentShader};
useGroundLights(shader);
const {spillMap,darkness}=shader.uniforms;
const source=(asset,x,z)=>{
  const root=compactModel(createAsset(asset));
  root.position.set(x,0,z);
  const houseLighting=prepareHouseLighting(root);
  updateHouseLighting(houseLighting,1);
  return {root,houseLighting};
};
const workshop=source('workshop',0,0);
const workshopLights=new Map([[shop.id,workshop]]);
const countLights=()=>selectBuildingLights(sys.nodes,workshopLights,new THREE.Vector3()).length;
assert.equal(countLights(),3);
updateHouseLighting(workshop.houseLighting,1,true);
assert.equal(countLights(),1,'only the entrance lamp uses the point light pool');
updateGroundLights(workshopLights,1);
assert.equal(lampGlints.geometry.drawRange.count,1);
updateHouseLighting(workshop.houseLighting,0);
assert.equal(countLights(),0);
disposeModel(workshop.root);
const house=source('house',0,0),street=source('streetlight',18,0);
const fixtures=new Map([[1,house],[2,street]]);
updateGroundLights(fixtures,1);
const texture=spillMap.value;
const sample=(x,z)=>{
  const {width,data}=texture.image;
  const at=coord=>Math.floor((coord+MAP_HALF)*width/(2*MAP_HALF));
  return data[at(x)+at(z)*width];
};
assert(sample(18,0)>150);
assert.equal(lampGlints.geometry.drawRange.count,2);
const revision=texture.version;
updateGroundLights(fixtures,.4);
assert.equal(texture.version,revision);
assert.equal(darkness.value,.4);
street.root.position.x=-22;
street.root.rotation.y=Math.PI;
updateGroundLights(fixtures,1);
assert.equal(sample(18,0),0);
assert(sample(-22.55,0)>sample(-21,0));
updateHouseLighting(house.houseLighting,1,true);
updateGroundLights(fixtures,1);
for(const pane of house.houseLighting.panes){
  assert.equal(pane.material.emissiveIntensity>0,pane.porch);
}
updateHouseLighting(house.houseLighting,0);
updateGroundLights(fixtures,1);
assert.equal(lampGlints.geometry.drawRange.count,1);
assert(sample(-22.55,0)>150);
updateHouseLighting(street.houseLighting,0);
updateGroundLights(fixtures,1);
assert.equal(darkness.value,0);
assert.equal(lampGlints.visible,false);
for(const {root} of fixtures.values())disposeModel(root);
console.log('PASS stable ground projection, relocation, porch-only mode and local switch isolation');
