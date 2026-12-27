// Which building comes first: the player's queue, then what the village lacks, then taste.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,HOUR} from './fixtures.mjs';
import {PROJECTS,requiredLoads,buildQueue,prioritize,moveInQueue,releaseFromQueue,save,restore,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {villageShortages,buildOrder} from '../web/v02/weekend/build-order.js';
import {validBuildOrder} from '../web/v02/weekend/build-order.js';

const keys=s=>buildQueue(s).map(row=>row.p.key);
const ready=(s,key,at={})=>{const p=addSite(s,key,{built:false,...at});p.delivered=requiredLoads(p);return p;};
const dry=s=>{for(const n of Object.values(s.infrastructure.nodes))n.water[0]=0;s.infrastructure.nodes[0].water[0]=6;};
const setUp=o=>{
  const v=village({seed:2,...o});
  delete v.s.opening;
  v.s.naturalLandVersion=v.s.gatheringLandVersion=v.s.seedlingLandVersion=1;
  for(const r of v.s.people){for(const k in r.needs)r.needs[k]=96;r.energy=90;}
  return v;
};

{ // A nearby volleyball court does not beat a pump while water runs low.
  const {s}=setUp({buildings:['kitchen'],emergencyFood:false,materials:{food:200}});
  const court=ready(s,'volleyball-court',{x:36,z:-8}),pump=ready(s,'water-pump',{x:47,z:4});
  s.infrastructure.nodes[0].maintainFresh=false;dry(s);
  assert.equal(villageShortages(s,PROJECTS).water.level,3);
  advance(s,{seconds:1});
  assert.deepEqual(keys(s).slice(0,2),['water-pump','volleyball-court']);
  assert.match(buildQueue(s)[0].reason,/Drinking water lasts about \d+ hours?\./);
  assert(s.people.some(r=>r.job===pump.id),'someone builds the pump');
  for(const r of s.people)if(r.job===court.id)assert(s.people.filter(o=>o.job===pump.id).length>=2,'the court only gets hands the pump has no room for');
  // The player's word is final.
  prioritize(s,court.id);
  assert.equal(keys(s)[0],'volleyball-court');
  assert.equal(buildQueue(s)[0].reason,'You put this first.');
  advance(s,{seconds:.2});
  assert(s.people.some(r=>r.job===court.id));
  releaseFromQueue(s,court.id);
  assert.equal(keys(s)[0],'water-pump');assert(!court.prioritized);
}
{ // Builders on a comfort go over when a shortage shows.
  const {s}=setUp({buildings:['kitchen','water-pump'],emergencyFood:false,materials:{food:200}});
  const court=ready(s,'volleyball-court',{x:36,z:-8}),barrel=ready(s,'well',{x:47,z:4});
  barrel.pendingMaterials={wood:1};
  advanceUntil(s,()=>s.people.some(r=>r.job===court.id),{seconds:60,message:'someone builds the court'});
  delete barrel.pendingMaterials;
  s.infrastructure.nodes[0].maintainFresh=false;dry(s);s.projects.find(p=>p.key==='water-pump').condition=0;
  advanceUntil(s,()=>s.people.some(r=>r.job===barrel.id),{seconds:HOUR,message:'a builder moves to the water tank'});
}
{ // What a building depends on comes just before it.
  const {s}=setUp({buildings:['kitchen'],grid:false});
  const court=ready(s,'volleyball-court'),sun=ready(s,'solar_farm'),pump=ready(s,'water-pump');
  s.infrastructure.nodes[0].maintainFresh=false;dry(s);advance(s,{seconds:1});
  assert.deepEqual(keys(s),['solar_farm','water-pump','volleyball-court']);
  assert.match(buildQueue(s)[0].reason,/^Powers the water pump/);
  // Behind the player's own choice, unless that cannot start without it.
  prioritize(s,pump.id);assert.deepEqual(keys(s),['water-pump','solar_farm','volleyball-court']);
  prioritize(s,court.id);assert.deepEqual(keys(s),['volleyball-court','water-pump','solar_farm']);
  releaseFromQueue(s);assert(!s.buildQueue);
}
{ // Parts made here: the workshop that makes them goes first, even in the player's queue.
  const {s}=setUp({buildings:['kitchen']});
  const home=addSite(s,'home-studio',{built:false}),bench=ready(s,'adobe-yard');
  home.billOfMaterials={adobe_bricks:100};home.localSupply={adobe_bricks:100};
  prioritize(s,home.id);
  assert.deepEqual(keys(s),['adobe-yard','home-studio']);
  assert.match(buildQueue(s)[0].reason,/^Makes parts for the/);
  assert(bench);
}
{ // Moving rows keeps what the player sees, and survives a save.
  const {s}=setUp({buildings:['kitchen']});
  const a=ready(s,'domino-pavilion'),b=ready(s,'music-gazebo'),c=ready(s,'volleyball-court');
  assert.deepEqual(buildOrder(s,PROJECTS).map(r=>r.p.id),[a.id,b.id,c.id]);
  assert(moveInQueue(s,c.id,-1));assert.deepEqual(buildOrder(s,PROJECTS).map(r=>r.p.id),[a.id,c.id,b.id]);
  assert(moveInQueue(s,a.id,1));assert.deepEqual(buildOrder(s,PROJECTS).map(r=>r.p.id),[c.id,a.id,b.id]);
  assert(!moveInQueue(s,c.id,-1));assert(c.prioritized);
  const {state,reason}=restoreWithReason(save(s));assert(state,reason);
  assert.deepEqual(buildQueue(state).map(r=>r.p.id),[c.id,a.id,b.id]);
  c.work=PROJECTS[c.key].work;advance(s,{seconds:.2});
  assert.deepEqual(s.buildQueue,[a.id]);assert(a.prioritized,'the next one takes its place');
  const bad=JSON.parse(save(s));bad.buildQueue=[1,1];assert.equal(restore(JSON.stringify(bad)),null);
  assert(!validBuildOrder({time:0,buildQueue:['x']}));
}
{ // Homes count as a need only while someone has none.
  const {s}=setUp({buildings:['kitchen']});
  for(let i=0;i<4;i++)addSite(s,'home-shared',{built:false,x:s.stock.x+6*i,z:s.stock.z+14});
  advance(s,{seconds:.2});
  assert.deepEqual(buildQueue(s).map(r=>r.band),[1,1,0,0]);
}
console.log('PASS village needs, dependencies, the player queue, reordering and saves decide the build order');
