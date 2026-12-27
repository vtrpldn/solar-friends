import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addSite,advance,HOUR,village} from './fixtures.mjs';
import {campLocation,footprint,placementError,PROJECTS,restore,save} from '../web/v02/weekend/simulation.js';
import {survey} from '../web/v02/weekend/ecology.js';
import {fieldWildlife} from '../web/v02/weekend/field-wildlife.js';
import {createAsset} from '../web/v02/library/catalog.js';
import {stumpModel} from '../web/v02/weekend/natural-look.js';
import {elevationAt} from '../web/v02/weekend/elevation.js';

function reload(s){
 const loaded=restore(save(s));
 assert.deepEqual(loaded?.nature,s.nature);
 return loaded;
}
{
 const {s}=village({seed:7});
 advance(s,{seconds:.2});
 // Two connected trees (-10,32 and -11,36) and one isolated tree (87,90).
 const trees=s.projects.filter(p=>PROJECTS[p.key].kind==='wild-tree');
 for(const p of trees)if(![9,17,19].includes(p.id))Object.assign(p,{felled:true,felledAt:s.time});
 function sample(slot,cover,corridor){
  s.time=slot*HOUR+.1;
  survey(s,PROJECTS,footprint,campLocation(s));
  const n=reload(s).nature;
  assert.deepEqual([n.cover,n.corridor],[cover,corridor],'survey '+slot);
 }
 sample(13,3,2);
 const before=structuredClone(s.nature);
 assert.equal(placementError(s,'orchard',81,88),'');
 const isolated=addSite(s,'orchard',{x:81,z:88});
 sample(13,3,2);
 assert.deepEqual(s.nature,before,'building does not repeat the hourly survey');
 sample(14,3,2);
 assert.deepEqual(s.nature.history,before.history);
 sample(15,3,2);
 assert.deepEqual(s.nature.history.map(h=>h.day),[0,1]);
 assert.deepEqual(s.nature.history[0],before.history[0]);
 s.projects.splice(s.projects.indexOf(isolated),1);
 sample(16,3,2);

 // Restore two neighbouring stands with a one-cell gap between them.
 for(const t of trees)if([10,567].includes(t.id)){delete t.felled;delete t.felledAt;}
 sample(17,5,2);
 assert.equal(placementError(s,'orchard',83,83),'');
 const bridge=addSite(s,'orchard',{x:83,z:83});
 sample(18,5,3);
 s.projects.splice(s.projects.indexOf(bridge),1);
 sample(18,5,3);
 sample(19,5,2);
}
{
 const {s}=village({seed:7});
 advance(s,{seconds:.2});
 const visit=s.nature.visits.find(v=>v.id==='toucan');
 const tree=s.projects.find(p=>p.id===visit.tree),asset=PROJECTS[tree.key].asset;
 const buildings=new Map(),ground=(x,z)=>elevationAt(x,z,s.elevationSeed,s.terrainPads);
 const x=(tree.x-32)*2,z=(tree.z-32)*2;
 function place(root){
  root.position.set(x,ground(x,z),z);
  buildings.set(tree.id,{root,standingTree:tree.felled?null:tree});
 }
 const sceneFor=state=>fieldWildlife(new THREE.Scene(),state,buildings,null,PROJECTS);
 function height(animals){
  animals.update(0);
  const pos=animals.position(visit.id);
  return pos.y-ground(pos.x,pos.z);
 }
 const before=structuredClone(s.nature);
 place(createAsset(asset));
 const animals=sceneFor(s),perched=height(animals);
 assert(perched>1);
 tree.felled=true;tree.felledAt=s.time;
 place(stumpModel(s,tree,asset));
 assert.equal(height(animals),0,'no floating visitor after felling');
 assert.equal(height(sceneFor(reload(s))),0,'same placement after reload');
 delete tree.felled;delete tree.felledAt;
 place(createAsset(asset));
 assert.equal(height(animals),perched);
 assert.deepEqual(s.nature,before,'perch changes leave the hourly sighting intact');
}
console.log('PASS orchard connectivity, hourly and daily sampling, changing perches and reload');
