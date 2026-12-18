import assert from 'node:assert/strict';
import {village,advance,DAY} from './fixtures.mjs';
import {tick,save,restore} from '../web/v02/weekend/simulation.js';
import {CAST} from '../web/v02/residents/roster.js';
import {createResident,poseResident} from '../web/v02/residents/rig.js';
import {hobbyFor,personalVisit} from '../web/v02/weekend/personal-hobbies.js';
import {conversationFor,finishConversation,enjoyHobby} from '../web/v02/weekend/resident-mind.js';
import {neighbourhoodSpeech} from '../web/v02/weekend/neighbourhood.js';
import {conversationMotion} from '../web/v02/weekend/resident-motion.js';

assert.equal(new Set(CAST.map(id=>hobbyFor({id}).title)).size,CAST.length);
const {s}=village({time:740});
for(const [i,r] of s.people.entries()){
  r.x=30+i;r.z=25;r.energy=95;
  for(const key in r.needs)r.needs[key]=95;
}
const [artist,friend]=s.people;
artist.needs.fun=10;
tick(s,.1);
assert.equal(artist.needTask?.animation,'sketch');
advance(s,{seconds:5});
assert(!artist.mind?.album);
advance(s,{seconds:32});
assert.equal(artist.mind.album.pages,1);
assert(!personalVisit(s,artist,null));
const copy=restore(save(s));
assert.deepEqual(copy.people[0].mind.album,artist.mind.album);
copy.people[0].mind.album.pages=-1;
assert.equal(restore(save(copy)),null);
artist.friendships={bento:40};
const exchange=conversationFor(s,artist,friend);
assert(exchange.album);
assert(!artist.mind.album.shared);
assert.equal(conversationMotion({id:artist.id,needTask:{kind:'social',elapsed:5,conversation:exchange}}),'showPage');
finishConversation(s,artist,friend,exchange);
assert(artist.mind.album.shared);
assert(!conversationFor(s,artist,friend).album);
s.time+=DAY;
s.rain=true;
assert(!personalVisit(s,s.people[3],null));
const attempt={elapsed:8,duration:38};
enjoyHobby(s,artist,attempt);
assert.equal(artist.mind.album.pages,1);
attempt.elapsed=26;
enjoyHobby(s,artist,attempt);
enjoyHobby(s,artist,attempt);
assert.equal(artist.mind.album.pages,2);

const {s:evening}=village({time:1205});
for(const [i,r] of evening.people.entries()){
  Object.assign(r,{x:30+i,z:25,energy:95,idleCycle:i===2?1:0});
  for(const key in r.needs)r.needs[key]=95;
}
evening.people[2].friendships={nina:30};
for(const key of ['earth','stone','logs','bamboo'])evening.materials[key]=99;
const actors=new Set(),guesses=new Set();
for(let f=0;f<550;f++){
  tick(evening,.1);
  for(const r of evening.people){
    const a=r.downtime;
    if(a?.kind!=='charades'||!a.sharedTime)continue;
    if(a.animation.startsWith('mime'))actors.add(r.id);
    if(a.sharedTime>=6 && neighbourhoodSpeech(r))guesses.add(neighbourhoodSpeech(r));
  }
}
assert(actors.size>=2 && guesses.size>=2,'friends swap roles and guess');
for(const id of CAST){
  const {rig}=createResident(id);
  for(const pose of ['write','sketch','photo','showPage','mimeBird','mimeTree','mimeFish']){
    for(const t of [.1,2,3.75,6.1,10])poseResident(rig,pose,t);
    rig.root.updateMatrixWorld();
    rig.root.traverse(n=>assert(n.matrixWorld.elements.every(Number.isFinite)));
  }
  poseResident(rig,'walk',0);
  for(const prop of ['cameraBody','notebook','pencil'])assert(!rig[prop].visible);
}
console.log('PASS personal collections, friendship, charades and prop transitions');
