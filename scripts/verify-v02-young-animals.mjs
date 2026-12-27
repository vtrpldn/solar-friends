import assert from 'node:assert/strict';
import * as THREE from 'three';
import {village} from './fixtures.mjs';
import {ANIMAL_RATIONS,ensureAnimalCare,HERD_SIZE,PASTURE_CAPACITY,RAISING} from '../web/v02/weekend/animal-care.js';
import {animateAnimals,collectAnimals} from '../web/v02/library/animal-motion.js';
import {compactModel,createAsset,disposeModel} from '../web/v02/library/catalog.js';
import {paintVillageModel} from '../web/v02/weekend/painted-village.js';
import {showHerd} from '../web/v02/weekend/herd-look.js';
import {animalRig,releaseRig} from '../web/v02/weekend/fauna-models.js';
import {fauna} from '../web/v02/weekend/fauna.js';

// Chicks and kids are drawn from birth, follow their mother without walking through the
// adults or their own siblings, then join the herd's lanes until they are full size.
for(const [kind,litter] of [['coop',6],['goat_pasture',2]]){
  const {s,sites:[p]}=village({buildings:[kind]}),care=ensureAnimalCare(s,p,kind);
  care.feed=ANIMAL_RATIONS[kind].fodder;care.water=ANIMAL_RATIONS[kind].water;
  const model=createAsset(kind);paintVillageModel(model);
  const root=compactModel(model),entry={root,asset:kind,animals:collectAnimals(root)},{animals}=entry;
  const base=HERD_SIZE[kind],{growing,nursing}=RAISING[kind];
  const show=left=>{if(left===null)delete care.brood;else care.brood={left};showHerd(entry,p,kind);};
  const size=()=>animals.at(-1).root.scale.x;
  show(null);assert.equal(animals.length,base);
  show(growing+1);assert.equal(animals.length,base,kind+' shows nothing before the birth');
  show(growing);assert.equal(animals.length,base+litter,kind+' shows the newborn');
  const young=size(),first=animals.at(-1).root;
  show(growing-nursing/2);
  assert.equal(animals.at(-1).root,first,'a growing litter keeps its models');
  assert(size()>young,'the litter grows');
  const boxes=animals.map(()=>new THREE.Box3()),previous=animals.map(()=>new THREE.Vector3());
  for(let i=0;i<1200;i++){
    animateAnimals(animals,20+i/30,care,ANIMAL_RATIONS[kind],PASTURE_CAPACITY);
    root.updateMatrixWorld(true);
    for(const [j,a] of animals.entries()){
      boxes[j].setFromObject(a.root,true);
      if(i&&a.follow)assert(a.root.position.distanceTo(previous[j])<.09,kind+' young move smoothly');
      previous[j].copy(a.root.position);
      if(a.follow)assert(boxes[j].min.y>-.012&&boxes[j].min.y<.16,kind+' young stay on the ground '+boxes[j].min.y);
      for(let k=0;k<j;k++){
        // Bodies, without outstretched ears, tails and horns.
        const gap=Math.hypot(a.root.position.x-animals[k].root.position.x,a.root.position.z-animals[k].root.position.z);
        assert(gap>(kind==='coop'?.11:.4),kind+' animals '+k+' and '+j+' walk through each other '+gap);
      }
    }
  }
  let freed=0;
  first.traverse(o=>o.geometry?.addEventListener('dispose',()=>freed++));
  show(growing-nursing-1);
  assert.equal(animals.length,base*2,kind+' shows its half-grown animals');
  assert(freed>0&&!first.parent,'the first models are released');
  assert(size()<.7&&Math.abs(animals[0].root.scale.x-1)<1e-6,kind+' half-grown size '+size());
  show(1);assert(size()>.95);
  delete care.brood;care.herd=2;show(null);
  assert.equal(animals.length,base*2);assert.equal(size(),1);
  delete care.herd;show(null);assert.equal(animals.length,base);
  disposeModel(root);
}
// Several groups can visit at once, so every species keeps to a small budget.
for(const id in fauna){
  const rig=animalRig(id);let triangles=0,draws=0;
  rig.root.traverse(o=>{if(o.isMesh){draws++;triangles+=o.geometry.attributes.position.count/3;}});
  assert(triangles<=850&&draws<=17,`${id}: ${triangles} triangles in ${draws} draws`);
  releaseRig(rig);
}
console.log('PASS chicks and kids appear, follow, grow up and are released; wildlife stays within its drawing budget.');
