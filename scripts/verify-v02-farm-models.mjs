import assert from 'node:assert/strict';
import * as THREE from 'three';
import {village} from './fixtures.mjs';
import {createAsset,compactModel,disposeModel} from '../web/v02/library/catalog.js';
import {collectAnimals,animateAnimals} from '../web/v02/library/animal-motion.js';
import {CROPS,ensureCultivation} from '../web/v02/weekend/cultivation.js';
import {createCultivationModel} from '../web/v02/weekend/cultivation-models.js';

const {s,sites:[house]}=village({buildings:['greenhouse']});
const {beds}=ensureCultivation(s,house);
function plants(action,work){
  s.operations=[{site:house.id,work,farm:{bed:0,action,work:100}}];
  const model=createCultivationModel(house,s), poses=new Set(), pose=new THREE.Matrix4();
  let lenses=0;
  model.traverse(node=>{
    // Only the lamp glass gets its own emissive material. Its arm and shade
    // still need the same matte finish as the rest of the greenhouse.
    if(node.material?.userData.fixtureLamp){
      lenses++;
      assert(node.material.userData.windowPane && node.userData.ownedMaterial,
        'greenhouse lamp can be switched independently');
    }else if(node.material?.isMeshStandardMaterial && !node.material.transparent)
      assert.match(node.material.customProgramCacheKey(),/village-matte/,'farm shares village shading');
    if(node.userData.crops)node.levels[0].object.traverse(part=>{
      if(!part.isInstancedMesh)return;
      for(let i=0;i<part.count;i++){
        part.getMatrixAt(i,pose);
        poses.add(pose.elements.join(','));
      }
    });
  });
  assert.equal(lenses,1,'one working entrance lamp on the live greenhouse');
  disposeModel(model);
  return poses;
}
for(const crop of Object.keys(CROPS)){
  beds.forEach(b=>Object.assign(b,{crop,stage:'harvestable',growth:1,ripeAt:s.time}));
  const full=plants('harvest',0), partial=plants('harvest',50);
  assert(partial.size>0 && partial.size<full.size,crop+' shows work in progress');
  for(const pose of partial)assert(full.has(pose),crop+' jumps when a neighbour is picked');
  assert.deepEqual(plants('clear',50),partial,crop+' clears progressively');
}

for(const id of ['goat_pasture','coop']){
  const pen=compactModel(createAsset(id)), actors=collectAnimals(pen);
  const facing=new THREE.Vector3(), delta=new THREE.Vector3();
  const forward=id==='coop'?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
  const previous=actors.map(()=>new THREE.Vector3());
  let headHeight=Infinity, travel=0;
  for(let n=0;n<600;n++){
    animateAnimals(actors,n/30);
    pen.updateMatrixWorld(true);
    const bounds=actors.map(a=>new THREE.Box3().setFromObject(a.root,true));
    for(const [i,{root,rig}] of actors.entries()){
      if(n){
        const step=delta.subVectors(root.position,previous[i]).dot(facing.copy(forward).applyQuaternion(root.quaternion));
        assert(step>=-1e-6,id+' walks backwards');
        travel+=step;
      }
      previous[i].copy(root.position);
      assert(Math.abs(bounds[i].min.y)<.001,id+' feet leave the ground');
      for(let j=0;j<i;j++)assert(!bounds[i].intersectsBox(bounds[j]),id+' overlaps another animal');
      headHeight=Math.min(headHeight,new THREE.Box3().setFromObject(rig.head,true).min.y);
    }
  }
  assert(travel>1 && headHeight<.04,id+' walks and reaches the ground to feed');
  disposeModel(pen);
}
console.log('PASS stable standing crops during harvest and clearing, shared farm finish, forward steps and grounded grazing.');
