import assert from "node:assert/strict";
import {
  plan,
  moveProject,
  route,
  placementError,
  save,
  restore,
  PROJECTS,
  walkSegmentClear,
  crossingAt,
  tick,
} from "../web/v02/weekend/simulation.js";
import { village, advanceUntil } from "./fixtures.mjs";
const s = village({ sandbox: true, fast: false }).s;
let site;
for (let z = 10; z < 65 && !site; z += 2)
  for (let x = 5; x < 23; x++)
    if (!placementError(s, "bridge", x, z)) {
      site = { x, z };
      break;
    }
assert.ok(site, "a bridge fits both banks");
const left = { x: site.x - 1, z: site.z + 0.5 },
  right = { x: site.x + 8, z: site.z + 0.5 };
assert.equal(
  route(s, right, left),
  null,
  "river blocks crossing before construction",
);
assert.equal(plan(s, "bridge", site.x, site.z), "");
const path = route(s, right, left);
assert.ok(path, "finished bridge connects banks");
let prior = right;
for (const step of path) {
  assert.ok(walkSegmentClear(s, prior, step));
  prior = step;
}
assert.ok(crossingAt(s, site.x + 4, site.z));
assert.ok(restore(save(s)), "bridge saves");
s.projects.at(-1).work = 0;
assert.equal(route(s, right, left), null, "unfinished bridge is not walkable");
const roads = village({ sandbox: true }).s;
const pads = JSON.stringify(roads.terrainPads);
for (let x = 50; x < 57; x++) assert.equal(plan(roads, "road", x, 50), "");
assert.ok(route(roads, { x: 49, z: 50 }, { x: 57, z: 50 }));
assert.ok(restore(save(roads)));
assert(roads.projects.every(p=>p.work===0), "Roads never use sandbox instant construction");
const plain = route(roads, {x:49,z:51}, {x:57,z:51});
assert(plain.every(p=>p.z===51), "Blueprints do not grant road path preference");
assert(walkSegmentClear(roads,{x:49,z:50},{x:57,z:50}), "Road plans leave the ground walkable");
const workers = new Set();
for(let i=0;i<96000 && roads.projects.some(p=>p.key==='road'&&p.work<PROJECTS.road.work);i++) {
  tick(roads,.1);
  roads.people.filter(r=>r.action==='build').forEach(r=>workers.add(r.id));
}
assert(workers.size>0, "Residents physically build the road");
assert(roads.projects.filter(p=>p.key==='road').every(p=>p.work===PROJECTS.road.work));
const preferred = route(roads, { x: 49, z: 51 }, { x: 57, z: 51 });
assert.ok(
  preferred.some((p) => p.z < 50.6),
  "prefer a short detour onto the completed road",
);
assert.equal(
  JSON.stringify(roads.terrainPads),
  pads,
  "roads do not flatten land",
);
assert.ok(placementError(roads, "bridge", 60, 60), "bridge requires river");
console.log(
  "PASS: bridge spans dry banks, connects only when complete, safe crossing segments, road placement and persistence without terrain flattening.",
);
const storyRoad = village({ sandbox: true, story: true }).s;
const stone = storyRoad.materials.stone, earth = storyRoad.materials.earth;
assert.equal(plan(storyRoad,'road',40,35),'');
assert.equal(storyRoad.materials.stone,stone-1);
assert.equal(storyRoad.materials.earth,earth-1);
const actions = new Set();
for(let i=0;i<12000 && storyRoad.projects[0].work<PROJECTS.road.work;i++) {
  tick(storyRoad,.1);
  storyRoad.people.filter(r=>r.job===storyRoad.projects[0].id).forEach(r=>actions.add(r.action));
}
for(const action of ['collect','carry','build']) assert(actions.has(action),action);
assert.equal(storyRoad.projects[0].delivered,2);
assert.equal(storyRoad.projects[0].work,PROJECTS.road.work);
assert(restore(save(storyRoad)));
console.log('PASS: residents deliver stone and earth, build roads in story and sandbox, and road benefits wait for completion.');

// A working path stays in the save under a new project. Other projects
// and active construction still reserve their space.
const lane = village({sandbox:true,buildings:[
  {key:'road',x:50,z:50},{key:'road',x:51,z:50},
  {key:'road',x:55,z:50},{key:'road',x:60,z:50,built:false},
]}).s;
lane.projects[0].roadFinish='cobble';
const originalPads=JSON.stringify(lane.terrainPads);
assert.ok(placementError(lane,'road',50,50));
assert.ok(placementError(lane,'garden-bench',60,50));
assert.equal(plan(lane,'garden-bench',50,50),'');
assert.equal(JSON.stringify(lane.terrainPads),originalPads);
assert.ok(placementError(lane,'streetlight',50,50));
assert.equal(plan(lane,'house',53,49,1),'');
const reopened=restore(save(lane));
assert.ok(reopened);
assert.equal(reopened.projects[0].roadFinish,'cobble');
assert(!walkSegmentClear(lane,{x:52,z:50},{x:58,z:50}));
const bench=lane.projects.find(p=>p.key==='garden-bench');
assert.equal(moveProject(lane,bench.id,51,50),'');
assert.ok(placementError(lane,'streetlight',51,50));
advanceUntil(lane,()=>!bench.removal,{seconds:1600,dt:.5,message:'bench relocation'});
assert.equal(bench.x,51);
assert.equal(placementError(lane,'streetlight',50,50),'');
assert.equal(lane.projects[0].roadFinish,'cobble');
assert.ok(restore(save(lane)));
assert.equal(placementError(storyRoad,'streetlight',40,35),'');
console.log('PASS furniture and buildings over finished paths, collision, grading and save reload');

const {planRoadStroke,planRoadLine,prioritize,cancelPath}=await import('../web/v02/weekend/simulation.js');
const {siteJobs}=await import('../web/v02/weekend/lens-data.js');
let painted=village({sandbox:true,fast:false}).s;
const stroke=[{x:50,z:50},{x:51,z:50},{x:51,z:51}];
const original=save(painted);
assert.ok(planRoadStroke(painted,[stroke[0],stroke[2]]));
assert.equal(save(painted),original);
assert.equal(planRoadStroke(painted,stroke),'');
assert.equal(planRoadLine(painted,stroke.at(-1),{x:52,z:51}),'');
assert.equal(new Set(painted.projects.map(p=>p.pathId)).size,1);
prioritize(painted,painted.projects.at(-1).id);
assert.equal(siteJobs(painted).size,1);
const paving=()=>painted.projects.filter(p=>p.key==="road" && p.work<PROJECTS.road.work);
let resumed=false;
for(let i=0;i<24000 && paving().length;i++){
  tick(painted,.1);
  assert(paving().slice(1).every(p=>!p.work),'path is laid in order');
  if(!resumed&&paving().length===3){
    painted=restore(save(painted));
    assert(painted);
    resumed=true;
    const partial=restore(save(painted));
    assert.equal(cancelPath(partial,partial.projects.find(p=>p.key==="road")),'');
    assert.equal(partial.projects.filter(p=>p.key==="road").length,1);
  }
}
assert(resumed);
assert.equal(paving().length,0);
assert.equal(painted.log.filter(line=>line.includes('village path ready')).length,1);
assert(painted.projects.filter(p=>p.key==="road").every(p=>!painted.infrastructure.nodes[p.id]));
assert(restore(save(painted)));
console.log('PASS painted path turns, extensions, ordered work, partial cancellation and reload');
