import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {plan,planRoadLine,save,restore} from '../web/v02/weekend/simulation.js';
import {ROAD_FINISHES,roadFinish,finishStroke,resurface,roadSwatch} from '../web/v02/weekend/road-finishes.js';

const {s}=village({sandbox:true});
const at=(x,z)=>s.projects.find(p=>p.x===x&&p.z===z);
assert.equal(plan(s,'road',51,50),'');
assert.equal(roadFinish(at(51,50)),'earth');
assert.equal(roadFinish({roadFinish:'obsolete'}),'earth');
const first=s.nextId;
assert.equal(planRoadLine(s,{x:49,z:50},{x:54,z:50}),'');
finishStroke(s.projects,first,'brick');
assert.equal(roadFinish(at(51,50)),'earth','crossing a road keeps its finish');
assert.equal(roadFinish(at(52,50)),'brick');
assert.equal(plan(s,'road',52,51),'');
assert.equal(resurface(s.projects,at(52,50),'row','flagstone'),3);
assert.equal(roadFinish(at(52,51)),'earth','junction branch stays untouched');
assert.equal(roadFinish(at(50,50)),'brick','stop at a different surface');
assert.equal(resurface(s.projects,at(52,51),'tile','flagstone'),1);
assert.equal(resurface(s.projects,at(52,50),'column','cobble'),2);
const loaded=restore(save(s));
assert.deepEqual(loaded.projects.map(roadFinish),s.projects.map(roadFinish));
assert.equal(resurface(s.projects,at(52,51),'tile','earth'),1);
assert.ok(!Object.hasOwn(at(52,51),'roadFinish'));
const swatches=Object.keys(ROAD_FINISHES).map(id=>roadSwatch(id));
for(const [i,{pixels,size}] of swatches.entries()){
  assert.equal(pixels.length,size*size*4);
  for(const other of swatches.slice(0,i))assert(!Buffer.from(pixels).equals(other.pixels));
}
console.log('PASS road finishes, stroke crossings, junctions, saved choices and samples');
