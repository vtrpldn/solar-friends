import assert from "node:assert/strict";
import {village,addSite,advance} from "./fixtures.mjs";
import {beginWalk,walkBy,endWalk,walkUnavailable,save,restore,PROJECTS} from "../web/v02/weekend/simulation.js";
import {onFoot} from "../web/v02/weekend/resident-control.js";
import {riverCenter} from "../web/v02/weekend/river-layout.js";
import {registerWorld,DEFAULT_SETTINGS} from "../web/v02/weekend/world-settings.js";

for(const sandbox of [false,true]){
  const {s}=village({sandbox});
  const r=s.people[0];
  for(const state of [{canoe:{}},{outsideWork:{}},{action:"town"},{tentPhase:"inside"},{sleepUntil:10}]){
    assert(walkUnavailable(s,{...r,...state}));
  }
  assert(beginWalk(s,r));
  assert(walkBy(s,r,-.18,0));
  const start=[r.x,r.z];
  advance(s,{seconds:3});
  assert.deepEqual([r.x,r.z],start,"scheduling cannot move the player");
  const loaded=restore(save(s));
  assert(loaded && !onFoot(loaded.people[0]));
  assert.deepEqual([loaded.people[0].x,loaded.people[0].z],start);
  endWalk(r);
  assert(!walkBy(s,r,.2,0));
  advance(s,{seconds:12});
  assert(r.downtime?.elapsed>0 || r.x!==start[0] || r.z!==start[1],"resident resumes work or leisure");
}
const {s}=village({sandbox:true});
const r=s.people[0];
// Isolate the channel from trees and other generated obstacles.
s.projects=[];
const x=Math.round(32+riverCenter(0,s.landSeed)/2);
Object.assign(r,{x:x-5,z:32});
assert(beginWalk(s,r));
assert(!walkBy(s,r,10,0),"cannot wade through the river");
const bridge=addSite(s,"bridge",{x:x-3,z:32,built:false});
assert(!walkBy(s,r,10,0));
bridge.work=PROJECTS.bridge.work;
assert(walkBy(s,r,10,0),"completed deck opens a route");
Object.assign(r,{x:45,z:45});
addSite(s,"home-cottage",{x:47,z:45});
assert(!walkBy(s,r,8,0),"cannot pass through a house");
assert(!walkBy(s,r,0,-100),"cannot leave the land");
registerWorld(s.landSeed,{...DEFAULT_SETTINGS,coast:"ocean",oceanReach:20});
assert(!walkBy(s,r,0,48),"cannot walk out to sea");
console.log("PASS resident control, reload, village duties, bridge, building, coast and boundaries");
