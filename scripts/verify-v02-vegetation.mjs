import assert from 'node:assert/strict';
import * as THREE from 'three';
import {village,addSite,advanceUntil} from './fixtures.mjs';
import {createAsset} from '../web/v02/library/catalog.js';
import {FLOWERING_TREES} from '../web/v02/library/tree-species.js';
import {PROJECTS,footprint,queueProduction,save,restore,campLocation} from '../web/v02/weekend/simulation.js';
import {BIOMES,DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {aquatic,plantColonies,plantingSpace,createPlantLayer} from '../web/v02/weekend/plant-layer.js';
import {createFoliageWind} from '../web/v02/weekend/foliage-wind.js';
import {footfallSquare} from '../web/v02/weekend/footfall.js';
import {riverCenter,riverWidth} from '../web/v02/weekend/river-layout.js';
import {accessRoadAt} from '../web/v02/weekend/road-layout.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';

const world=(x,z)=>new THREE.Vector3((x-32)*2,0,(z-32)*2);
const camera=new THREE.OrthographicCamera(-26,26,20,-20,.1,300);
camera.position.set(32,35,32);
camera.lookAt(0,0,0);
for(const [biome,land] of Object.entries(BIOMES)){
  const {s}=village({seed:7});
  applySettings(s,{...DEFAULT_SETTINGS,biome});
  ensureNaturalLand(s,PROJECTS);
  const trees=s.projects.filter(p=>PROJECTS[p.key].kind==='wild-tree').map(p=>PROJECTS[p.key].asset);
  assert.deepEqual([...new Set(trees.filter(id=>FLOWERING_TREES[id]))].sort(),[...land.flowering].sort());
  const before=save(s), after=restore(before);
  assert(after);
  const items=plantColonies(s,PROJECTS,biome);
  assert.deepEqual(plantColonies(after,PROJECTS,biome),items,'restoring the plot preserves colonies');
  const kinds=new Set(items.map(p=>p.kind));
  const signature={amazonia:['maranta','vitoria'],pantanal:['aguape','arrowhead'],pampa:['caraguata','cortaderia'],'mata-atlantica':['anthurium','xaxim'],cerrado:['capim-dourado','canela'],caatinga:['xique','melon']};
  for(const [region,plants] of Object.entries(signature))for(const kind of plants){
    if(kind==='arrowhead'&&biome==='amazonia')continue;
    assert.equal(kinds.has(kind),biome===region,biome+' habitat for '+kind);
  }
  for(const id of [...land.riparian,...land.upland])assert(trees.includes(id),biome+' missing '+id);
  assert(kinds.has('cattail') && kinds.has('lilies'));
  assert.equal(kinds.has('prickly'),biome==='caatinga');
  assert.equal(kinds.has('heliconia'),['mata-atlantica','amazonia'].includes(biome));
  assert.equal(kinds.has('everlasting'),['cerrado','caatinga','pampa'].includes(biome));
  for(const p of items){
    assert(!accessRoadAt(p.x,p.z,1.4));
    const z=(p.z-32)*2, gap=Math.abs((p.x-32)*2-riverCenter(z,s.landSeed))-riverWidth(z,s.landSeed);
    if(aquatic(p.kind))assert(gap<0 && gap>-1.4);
    else assert(gap>0);
  }
  const layer=createPlantLayer(items,createFoliageWind());
  layer.update(s,world,plantingSpace(s,PROJECTS,footprint,campLocation(s)));
  layer.frame(camera);
  const visible=layer.root.children.reduce((n,m)=>n+m.count,0);
  assert(visible>0&&visible<items.length*.3,'only nearby instances go to the renderer');
  for(const mesh of layer.root.children){
    const {position,color,normal}=mesh.geometry.attributes;
    assert.equal(position.count,color.count);
    assert.equal(position.count,normal.count);
    for(const attr of [position,color,normal])assert(attr.array.every(Number.isFinite));
  }
  assert.equal(save(s),before,'displaying the plants leaves the simulation alone');
  console.log(biome,trees.length,'trees,',items.length,'clumps,',visible,'in view');
}

const height=id=>new THREE.Box3().setFromObject(createAsset(id),true).max.y;
for(const kind of Object.keys(FLOWERING_TREES)){
  assert(height(kind+'-young-0')<height(kind+'-young-1'));
  assert(height(kind+'-young-1')<height(kind));
}
const {s}=village({seed:0,camp:'shade'});
const tree=addSite(s,'wild-ipe_rosa',{x:37,z:32});
tree.natural=true;
syncInfrastructure(s,PROJECTS);
assert.equal(queueProduction(s,tree.id,'fell_tree'),'');
advanceUntil(s,()=>tree.felled&&s.materials.logs===12,{seconds:1800,message:'collect flowering tree logs'});
assert(restore(save(s)).projects.find(p=>p.id===tree.id).felled);

// A growing field, a road, and a well-used path all clear the actual ground.
const field=addSite(s,'field',{x:28,z:34});
field.fieldSize=[2,2];
const clear=()=>plantingSpace(s,PROJECTS,footprint,campLocation(s));
assert(clear()(31,34));
field.fieldSize=[4,2];
assert(!clear()(31,34));
field.fieldSize=[2,2];
addSite(s,'road',{x:31,z:34});
assert(!clear()(31,34));
const tuft={kind:'fern',x:32,z:32,scale:1,rotation:0,variant:0};
const layer=createPlantLayer([tuft],createFoliageWind());
const mesh=layer.root.children[0];
layer.update(s,world,()=>true);
layer.frame(camera);
assert.equal(mesh.count,1);
s.footfall.squares[footfallSquare(32,32)]=200;
layer.update(s,world);
layer.frame(camera);
assert.equal(mesh.count,0);
camera.position.set(90,35,90);
camera.lookAt(100,0,100);
s.footfall.squares={};
layer.update(s,world);
layer.frame(camera);
assert.equal(mesh.count,0,'offscreen clump is culled');
camera.lookAt(0,0,0);
layer.frame(camera);
assert.equal(mesh.count,1,'regrown clump appears on return');
console.log('PASS flowering tree harvest, seeded habitats, clearances, footpath recovery and camera culling');
