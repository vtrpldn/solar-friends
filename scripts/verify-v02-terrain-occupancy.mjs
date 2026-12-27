import assert from 'node:assert/strict';
import {village,addSite} from './fixtures.mjs';
import {placementError,planField,restore,save} from '../web/v02/weekend/simulation.js';
import {elevationVertex} from '../web/v02/weekend/elevation.js';
import {terraform} from '../web/v02/weekend/terraform.js';

const fresh = () => village({sandbox:true,seed:42}).s;
const height = (s,x=60,z=60) => elevationVertex(x,z,s.elevationSeed,s.terrainPads);
const occupied = s => placementError(s,'streetlight',62,62);

{
  const s=fresh(), tree=addSite(s,'wild-pau_brasil',{x:62,z:62});
  tree.natural=true;
  const initial=height(s);
  assert.match(occupied(s),/^A tree occupies/, "the message names the tree");
  assert.equal(terraform(s,60,60,'raise',4),false);
  tree.felled=true;
  tree.felledAt=s.time;
  assert.equal(occupied(s),'');
  assert(terraform(s,60,60,'raise',4),'a cleared tree must release its site');
  assert.equal(height(s),initial+.6);
  const loaded=restore(save(s));
  assert(loaded);
  assert.equal(height(loaded),height(s));
  assert.equal(occupied(loaded),'');
}

for (const kind of ['field','rotated field','supply-2','supply-3']) {
  const s=fresh();
  if (kind.includes('field')) {
    const rotated=kind==='rotated field';
    assert.equal(planField(s,rotated?61:54,rotated?54:61,[9,2],Number(rotated)),'');
  } else {
    addSite(s,kind,{x:59,z:62}).natural=true;
  }
  const initial=height(s);
  assert.match(occupied(s),/occupies/);
  for (const tool of ['raise','lower','flatten']) {
    terraform(s,60,60,tool,4,tool==='flatten'?9:null);
    assert.equal(height(s),initial,`${tool} moved the far end of ${kind}`);
  }
  // A large brush straddling the site can still edit open ground.
  const outside=height(s,68,60);
  assert(terraform(s,68,60,'raise',12));
  assert.equal(height(s,68,60),outside+.6);
  assert.equal(height(s),initial);
  const loaded=restore(save(s));
  assert(loaded);
  assert.equal(height(loaded),initial);
  assert.equal(occupied(loaded),occupied(s));
}
console.log('PASS cleared trees release ground and ungraded field and deposit footprints stay protected');
