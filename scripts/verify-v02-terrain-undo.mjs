import assert from 'node:assert/strict';
import {village,addSite,advanceUntil} from './fixtures.mjs';
import {erasePathStroke,placementError,plan,restore,save} from '../web/v02/weekend/simulation.js';
import {elevationVertex} from '../web/v02/weekend/elevation.js';
import {terraform,undoTerrainEdit} from '../web/v02/weekend/terraform.js';

const height=(s,x)=>elevationVertex(x,60,s.elevationSeed,s.terrainPads);
const roadError=s=>placementError(s,'road',62,62);
function checkReload(s) {
  const loaded=restore(save(s));
  assert(loaded);
  assert.deepEqual(loaded.terrainPads,s.terrainPads);
  assert.equal(roadError(loaded),roadError(s));
  for (const x of [60,66]) assert.equal(height(loaded,x),height(s,x));
  // The undo stack belongs to the editing session, never to the save.
  assert.equal(undoTerrainEdit(loaded,[]),'empty');
}
for (const radius of [4,12]) {
  const {s}=village({sandbox:true,seed:42}), history=[];
  const initial=structuredClone(s.terrainPads);
  const edit=(tool,x,r,level=null)=>{
    const previous=s.terrainPads.find(p=>p.terraform);
    assert(terraform(s,x,60,tool,r,level));
    history.push(previous);
  };
  edit('raise',60,12);
  const first=structuredClone(s.terrainPads), shoulder=height(s,66);
  edit('flatten',60,radius,8);
  assert.equal(height(s,60),8);
  assert.equal(plan(s,'road',62,62),'');
  assert.equal(terraform(s,60,60,'lower',4),false);
  assert.match(roadError(s),/occupies/);
  if(radius===12)assert.notEqual(height(s,66),shoulder);
  assert.equal(undoTerrainEdit(s,history),radius===12?'partial':'blocked');
  assert.equal(height(s,60),8);
  assert.equal(height(s,66),shoulder);
  assert.equal(history.length,2);
  checkReload(s);
  const pending=save(s);
  for(let i=0;i<2;i++){
    assert.equal(undoTerrainEdit(s,history),'blocked');
    assert.equal(save(s),pending);
    assert.equal(history.length,2);
  }
  // A new open-ground stroke must not consume the deferred undo.
  edit('lower',76,4);
  assert.equal(undoTerrainEdit(s,history),'complete');
  assert.equal(save(s),pending);
  assert.equal(erasePathStroke(s,[{x:62,z:62}]),'');
  assert.equal(roadError(s),'');
  assert.equal(undoTerrainEdit(s,history),'complete');
  assert.deepEqual(s.terrainPads,first);
  checkReload(s);
  assert.equal(undoTerrainEdit(s,history),'complete');
  assert.deepEqual(s.terrainPads,initial);
  assert.equal(history.length,0);
  checkReload(s);
}
console.log('PASS mixed and blocked terrain undo, repeated retry, road removal and reload');

// A finished path stays protected while residents are lifting it. The same
// pending stroke becomes reversible only once the tile actually leaves.
{
  const {s}=village({sandbox:true,seed:42});
  s.naturalLandVersion=s.gatheringLandVersion=s.seedlingLandVersion=1;
  const initial=height(s,60), history=[undefined];
  assert(terraform(s,60,60,'raise',4));
  const tile=addSite(s,'road',{x:62,z:62});
  assert.equal(undoTerrainEdit(s,history),'blocked');
  assert.equal(erasePathStroke(s,[tile]),'');
  assert(tile.removal);
  assert.equal(undoTerrainEdit(s,history),'blocked');
  assert.equal(height(s,60),initial+.6);
  // Start at the final second of lifting to isolate the protection boundary.
  tile.removal.work=tile.removal.required-1;
  advanceUntil(s,()=>!s.projects.includes(tile),{message:'lifting the protected path'});
  assert.equal(undoTerrainEdit(s,history),'complete');
  assert.equal(height(s,60),initial);
  assert.equal(roadError(s),'');
  checkReload(s);
}
