import assert from 'node:assert/strict';
import {route,enableFastNavigation,tick,PROJECTS,requiredLoads} from '../web/v02/weekend/simulation.js';
import {village} from './fixtures.mjs';
const {s}=village({sandbox:true}),plain=structuredClone(s),from={x:48,z:48},to={x:58,z:58};
function compare(){assert.deepEqual(route(s,from,to),route(plain,from,to));}
compare();const expected=route(s,from,to),consumed=route(s,from,to);consumed.shift();assert.deepEqual(route(s,from,to),expected,'walking cannot consume the cached route');
for(const state of [s,plain])state.projects.push({id:1,key:'home-cottage',x:51,z:51,work:0,rotation:0});compare();
for(const state of [s,plain])state.projects[0].work=PROJECTS['home-cottage'].work;compare();
for(const state of [s,plain])state.projects[0].rotation=1;compare();
for(const state of [s,plain])state.projects[0].x=65;compare();
for(const state of [s,plain])state.landSeed=43;compare();
const {s:slow}=village({fast:false}),fast=structuredClone(slow);enableFastNavigation(fast);
for(let i=0;i<1000;i++){tick(slow,.1);tick(fast,.1);}
assert.deepEqual(fast,slow,'cached navigation preserves the full simulated state');
// A walker who stopped a rounding error short of a half-metre mark is not the point on the mark.
// Here the mark is the edge of a road and the walker stands a hair off it, so the two get
// different paths. The cache must give each its own, whichever is asked about first.
{
  const {s:bare}=village({sandbox:true,fast:false});
  bare.projects.push({id:bare.nextId++,key:'road',x:20,z:-1,rotation:0,work:PROJECTS.road.work,delivered:requiredLoads('road')});
  const onEdge={x:20,z:-.5},besideIt={x:20,z:-0.49999999999999994},along={x:20,z:-1.5};
  const straight=route(bare,onEdge,along),stepping=route(bare,besideIt,along);
  assert.equal(straight.length,1,'from its edge the road is followed straight');
  assert.ok(stepping.length>1,'from beside the road the walker steps onto it first');
  const edgeFirst=structuredClone(bare),alone=structuredClone(bare);
  enableFastNavigation(edgeFirst);enableFastNavigation(alone);
  assert.deepEqual(route(edgeFirst,onEdge,along),straight);
  assert.deepEqual(route(edgeFirst,besideIt,along),stepping,'a point beside a remembered one gets its own answer');
  assert.deepEqual(route(alone,besideIt,along),stepping);
  assert.deepEqual(route(alone,onEdge,along),straight,'and the remembered point is not answered for its neighbour');
}
console.log('PASS cached and uncached paths, consumed-array isolation, construction/rotation/movement/terrain invalidation, points a rounding error apart and identical simulated state');
