import {coastAt} from './coast-layout.js';
// Low plants are scenery. All coordinates here are map cells until the
// instance is seated on the terrain. A separate seed keeps layouts and
// resource quantities independent of the number of leaves and flowers.
import * as THREE from 'three';
import {CELL_MIN, CELL_MAX, MAP_CELLS} from './map-size.js';
import {landRandom} from './land-layout.js';
import {terrainNoise} from './terrain-noise.js';
import {riverCenter, riverWidth, riverBankAt} from './river-layout.js';
import {accessRoadAt} from './road-layout.js';
import {understory} from './understory.js';
import {campRect} from './camp.js';
import {trodden} from './footfall.js';
import {applyMatteFinish} from './painted-village.js';

const habitats = {
  amazonia:{shade:['fern','heliconia'],open:['spires','heliconia','fern'],bank:['fern','heliconia']},
  pantanal:{shade:['fern','plume'],open:['plume','spires'],bank:['plume','fern','plume']},
  pampa:{shade:['plume','daisies'],open:['plume','plume','daisies','everlasting'],bank:['plume','spires']},
  'mata-atlantica': {
    shade: ['fern','fern','heliconia'], open: ['daisies','spires','plume'], bank: ['heliconia','fern'],
  },
  cerrado: {
    shade: ['everlasting','plume','plume'], open: ['plume','everlasting','plume','spires'], bank: ['fern','plume'],
  },
  caatinga: {
    shade: ['rosette','prickly','rosette'], open: ['plume','prickly','rosette','everlasting'], bank: ['plume','rosette'],
  },
};
const pick = (items, random) => items[Math.floor(random()*items.length)];

export function plantColonies(s, defs, biome) {
  const seed = s.landSeed, random = landRandom(seed ^ 0x82b13);
  const habitat = habitats[biome], dry = biome === 'caatinga', items = [];
  function put(kind, x, z, scale, bank = false) {
    if (x < CELL_MIN+1 || z < CELL_MIN+1 || x > CELL_MAX-1 || z > CELL_MAX-1 ||
        coastAt(x,z,8,seed) || accessRoadAt(x,z,1.4) || Math.hypot(x-s.stock.x,z-s.stock.z)<3.5 ||
        (!bank && riverBankAt(x,z,.8,seed))) return;
    items.push({kind, x, z, scale, rotation:random()*Math.PI*2, variant:random()<.5?0:1});
  }
  function cluster(kind, x, z, count, spread, size) {
    const angle=random()*Math.PI, cos=Math.cos(angle), sin=Math.sin(angle);
    for(let i=0;i<count;i++){
      const t = i ? (random()-.5)*spread : 0, side = (random()-.5)*spread*.42;
      put(kind,x+cos*t-sin*side,z+sin*t+cos*side,size*(.68+random()*.65));
    }
  }
  // One species forms a loose colony beneath several neighbouring crowns.
  // Include the former crowns of felled trees so nearby plants stay put.
  for(const tree of s.projects) {
    if(defs[tree.key].kind!=='wild-tree'||random()>.41)continue;
    const patch=terrainNoise(tree.x/5,tree.z/5,seed^0x524ad);
    const pool=habitat.shade;
    const kind=pool[Math.min(pool.length-1,Math.floor(patch*pool.length))];
    const side=random()*Math.PI*2;
    cluster(kind, tree.x+Math.cos(side)*1.22, tree.z+Math.sin(side)*1.22, 2+Math.floor(random()*3), 3, 1.17);
  }
  // Open ground has long, uneven drifts with smaller satellite patches.
  // Leave bare stretches between them, especially in the dry interior.
  for(let i=0;i<(dry?116:170);i++){
    const x=CELL_MIN+random()*MAP_CELLS, z=CELL_MIN+random()*MAP_CELLS;
    const kind=pick(habitat.open,random), spread=2.4+random()*4;
    cluster(kind,x,z,3+Math.floor(random()*5),spread,1.04);
    if(random()<.6)cluster(pick(habitat.open,random),x+spread*.36,z-1.25,3,2.3,.82);
  }
  // Reeds follow the actual curve of each bank, with lilies tucked inside
  // the waterline. Keep the centre of the channel clear.
  for(const side of [-1,1]){
    for(let start=CELL_MIN+2;start<CELL_MAX-2;start+=2.3+random()*(dry?8:5)){
      const fringe=pick(habitat.bank,random), pads=random()<(dry?.19:.5);
      for(let j=0;j<5;j++){
        const z=start+random()*2.9, wz=(z-32)*2;
        const width=riverWidth(wz,seed), bank=32+(riverCenter(wz,seed)+side*width)/2;
        put('cattail',bank+side*(.08+random()*.41),z,.63+random()*.6,true);
        if(j<3)put(fringe,bank+side*(1.15+random()*1.4),z,.84+random()*.63,true);
        if(j<2&&pads&&width>1.95)put('lilies',bank-side*(.46+random()*.19),z,.79+random()*.54,true);
      }
    }
  }
  return items;
}

// Keep a half-cell shoulder around built sites, crops, bridges, the camp
// and gatherable deposits. Each clump needs at most four cell lookups.
export function plantingSpace(s, defs, footprint, camp) {
  const occupied=new Uint8Array(MAP_CELLS*MAP_CELLS);
  const index=(x,z)=>x-CELL_MIN+(z-CELL_MIN)*MAP_CELLS;
  function cover(x,z,w,d){
    for(let dz=0;dz<d;dz++)for(let dx=0;dx<w;dx++)occupied[index(x+dx,z+dz)]=1;
  }
  for(const p of s.projects){
    if(defs[p.key].kind==='wild-tree')continue;
    const [w,d]=footprint(p);
    cover(p.x,p.z,w,d);
  }
  if(camp){
    const {x,z,w,d}=campRect(camp);
    cover(x,z,w,d);
  }
  return (x,z)=>{
    const l=Math.floor(x),r=Math.ceil(x),t=Math.floor(z),b=Math.ceil(z);
    return !occupied[index(l,t)]&&!occupied[index(l,b)]&&!occupied[index(r,t)]&&!occupied[index(r,b)];
  };
}

export function createPlantLayer(items, wind) {
  const root=new THREE.Group(), groups=new Map();
  root.name='Meadow and river plants';
  for(const item of items){
    const key=item.kind+'-'+item.variant;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true,side:THREE.DoubleSide});
  applyMatteFinish(material);
  const sway=wind.groundCover(material);
  const batches=[];
  for(const [key,plants] of groups){
    const {kind,variant}=plants[0];
    const geometry=understory(kind,0x8965+variant*451);
    const mesh=new THREE.InstancedMesh(geometry,material,plants.length);
    mesh.name=key;
    mesh.frustumCulled=false; // individual instances culled in frame()
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow=kind!=='lilies';
    mesh.receiveShadow=true;
    mesh.customDepthMaterial=sway;
    root.add(mesh);
    batches.push({mesh,plants});
  }
  // Keep the world points for visibility tests. Moving the camera needs no
  // terrain queries, and an unchanged camera needs no new instance buffers.
  const transform=new THREE.Object3D();
  const clip=new THREE.Matrix4(), lastClip=new THREE.Matrix4(), view=new THREE.Frustum();
  const bounds=new THREE.Sphere(new THREE.Vector3(),3); // including sway and short shadows
  let dirty=true;
  function update(s, world, clear) {
    for(const p of items){
      if(clear){
        p.clear=clear(p.x,p.z);
        if(p.clear){
          transform.position.copy(world(p.x,p.z));
          if(p.kind==='lilies')transform.position.y=.078;
          if(p.kind==='cattail')transform.position.y=.03;
          transform.rotation.y=p.rotation;
          transform.scale.setScalar(p.scale);
          transform.updateMatrix();
          (p.matrix??=new THREE.Matrix4()).copy(transform.matrix);
        }
      }
      const visible=p.clear&&!trodden(s,p.x,p.z);
      if(visible!==p.visible)dirty=true;
      p.visible=visible;
    }
    if(clear)dirty=true;
  }
  function frame(camera){
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!dirty&&lastClip.equals(clip))return;
    lastClip.copy(clip);
    dirty=false;
    view.setFromProjectionMatrix(clip);
    for(const {mesh,plants} of batches){
      let count=0;
      for(const p of plants){
        if(!p.visible)continue;
        bounds.center.setFromMatrixPosition(p.matrix);
        if(view.intersectsSphere(bounds))mesh.setMatrixAt(count++,p.matrix);
      }
      mesh.count=count;
      mesh.visible=count>0;
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {root,update,frame};
}
