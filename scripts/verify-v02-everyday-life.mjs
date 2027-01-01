import assert from 'node:assert/strict';
import {village,advanceUntil,advance,HOUR} from './fixtures.mjs';
import {grow} from '../web/v02/weekend/friction.js';
import {tick} from '../web/v02/weekend/simulation.js';
import {thermosBreak,everydayLine} from '../web/v02/weekend/everyday-life.js';
import {createResident,poseResident,RESIDENT_IDS} from '../web/v02/residents/rig.js';

const hot={time:5*HOUR,weather:{temperatureC:32}};
assert.equal(thermosBreak(hot,{id:'iara'},0).animation,'terere');
assert.equal(thermosBreak(hot,{id:'bento'}).animation,'cafe');
assert.equal(thermosBreak(hot,{id:'mateus'}).animation,'terere');
assert.equal(thermosBreak({...hot,time:11*HOUR},{id:'iara'},0),undefined);
assert.equal(thermosBreak({...hot,time:0,weather:{temperatureC:17}},{id:'pedro'},0).animation,'chimarrao');

// A rainy morning. Both people must actually arrive before the exchange.
const {s,sites:[roof]}=village({time:0,buildings:[{key:'table-canopy',x:34,z:25}]});
for(const [i,r] of s.people.entries()){
  Object.assign(r,{x:30+i,z:25,energy:95});
  for(const need of Object.keys(r.needs))r.needs[need]=95;
}
for(const id of ['earth','stone','logs','bamboo'])s.materials[id]=99;
tick(s,.1);
assert(s.rain);
const pair=s.people.filter(r=>r.downtime?.site===roof.id && r.downtime.kind==='thermos');
assert.equal(pair.length,2);
assert(pair.every(r=>!r.downtime.companion));
advanceUntil(s,()=>pair.every(r=>r.downtime?.companion),{seconds:25,message:'meet under the canopy'});
const lines=()=>pair.map(r=>everydayLine(s,r,r.downtime));
const first=lines();
assert.equal(first.filter(Boolean).length,1);
advance(s,{seconds:4});
const reply=lines();
assert.equal(reply.filter(Boolean).length,1);
assert.notEqual(first.findIndex(Boolean),reply.findIndex(Boolean));
advance(s,{seconds:8});
for(const [i,r] of pair.entries()){
  assert.equal(r.friendships[pair[1-i].id],grow(0,.75));
  assert.equal(thermosBreak(s,r,i),undefined);
}
advance(s,{seconds:20});
assert(pair.every(r=>r.downtime?.kind!=='thermos'));

for(const id of RESIDENT_IDS){
  const {rig}=createResident(id);
  for(const drink of ['cafe','terere','chimarrao']){
    poseResident(rig,drink,0);
    const y=rig[drink].position.y;
    poseResident(rig,drink,3);
    assert(rig[drink].position.y>y+.1);
  }
  poseResident(rig,'violao',0);
  assert(rig.violao.visible);
  for(const [t,leg] of [[0,0],[.78,1]]){
    poseResident(rig,'embaixadinhas',t);
    const foot=rig.legs[leg].shoe;
    const p=rig.root.worldToLocal(foot.getWorldPosition(foot.position.clone()));
    assert(Math.abs(p.x-rig.football.position.x)<.01 && Math.abs(p.y+.17-rig.football.position.y)<.02);
  }
  poseResident(rig,'ginga',.82);
  poseResident(rig,'walk',1);
  for(const item of ['cafe','chimarrao','terere','football','violao'])assert(!rig[item].visible);
}
console.log('PASS weather, covered breaks, conversation, friendship, foot contact and prop cleanup');
