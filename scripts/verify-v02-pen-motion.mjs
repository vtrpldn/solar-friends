import assert from 'node:assert/strict';
import * as THREE from 'three';
import {village} from './fixtures.mjs';
import {ANIMAL_RATIONS, ensureAnimalCare, PASTURE_CAPACITY} from '../web/v02/weekend/animal-care.js';
import {animateAnimals, collectAnimals} from '../web/v02/library/animal-motion.js';
import {compactModel, createAsset, disposeModel} from '../web/v02/library/catalog.js';
import {paintVillageModel} from '../web/v02/weekend/painted-village.js';

for (const id of ['coop', 'goat_pasture']) {
  const {s,sites:[p]} = village({buildings:[id]});
  const goat = id==='goat_pasture', ration = ANIMAL_RATIONS[id], care = ensureAnimalCare(s,p,id);
  const model = createAsset(id);
  paintVillageModel(model);
  const root = compactModel(model), animals = collectAnimals(root);
  const {feed,drink,grass} = animals.pen;
  const pose = t => animateAnimals(animals,t,care,ration,PASTURE_CAPACITY);
  if (goat) Object.assign(care,{grazing:true,grassKg:0});
  pose(0);
  assert(!feed.visible && !drink.visible,'empty stations');
  const bare = goat && grass.geometry.drawRange.count;
  care.feed = ration.fodder;
  care.water = ration.water / 2;
  if (goat) care.grassKg = PASTURE_CAPACITY;
  pose(1/30);
  assert(feed.scale.y>0 && feed.scale.y<1,'trough eases up on refill');
  const paused = feed.scale.y;
  pose(1/30);
  assert.equal(feed.scale.y,paused,'refill freezes while paused');
  pose(10);
  assert.equal(feed.scale.y,1);
  assert.equal(drink.scale.y,.5);
  if (goat) assert(grass.geometry.drawRange.count>bare && grass.scale.y===1,'pasture regrows');

  const contacts = animals.map(()=>new Set());
  const bounds = animals.map(()=>new THREE.Box3());
  const previous = animals.map(()=>new THREE.Vector3());
  const head = new THREE.Box3(), delta = new THREE.Vector3(), forward = new THREE.Vector3();
  for (let i=0; i<1500; i++) {
    pose(10+i/30);
    root.updateMatrixWorld(true);
    for (const [j,animal] of animals.entries()) {
      const body = animal.root;
      if (i) {
        delta.subVectors(body.position,previous[j]);
        forward.set(goat?1:0,0,goat?0:1).applyQuaternion(body.quaternion);
        assert(delta.length()<.06 && delta.dot(forward)>=-1e-6, id+' walks smoothly forward');
      }
      previous[j].copy(body.position);
      const box = bounds[j].setFromObject(body,true);
      assert(Math.abs(box.min.y)<.001, id+' stands on the ground');
      for (let k=0;k<j;k++) assert(!box.intersectsBox(bounds[k]),id+' animals keep apart');
      head.setFromObject(animal.rig.head,true);
      for (const trough of [feed,drink]) {
        // The beak or muzzle actually reaches the contents, even at half depth.
        const top = trough.position.y + trough.geometry.parameters.height*trough.scale.y;
        if (Math.abs(head.min.y-top)>.02) continue;
        const tip = head.getCenter(new THREE.Vector3());
        trough.worldToLocal(tip);
        const {width,depth} = trough.geometry.parameters;
        if (Math.abs(tip.x)<width/2 && Math.abs(tip.z)<depth/2) contacts[j].add(trough);
      }
    }
  }
  for (const touches of contacts) assert.equal(touches.size,2,id+' visits feed and drinking water');
  disposeModel(root);
}
console.log('PASS livestock visit both troughs, avoid each other, track reserves and regrowing pasture.');
