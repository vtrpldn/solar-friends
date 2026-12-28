import assert from 'node:assert/strict';
import {village,advance,advanceUntil,HOUR} from './fixtures.mjs';
import {grow} from '../web/v02/weekend/friction.js';
import {PROJECTS,route,tick,save,restore,removeProject,moveProject,walkSegmentClear} from '../web/v02/weekend/simulation.js';
import {COMMUNITY} from '../web/v02/library/community-defs.js';
import {capacity,inviteFriends,invited,leisurePlaces,leisureVisit,reserveLeisure,visitorsAt} from '../web/v02/weekend/leisure.js';
import {eventSites,planEvent,communityVisitors,cancelEvent} from '../web/v02/weekend/village-life.js';
import {feelOf} from '../web/v02/weekend/venue-feel.js';
import {createScalePreview} from '../web/v02/weekend/scale-preview.js';
import {buildingCategory} from '../web/v02/weekend/build-categories.js';
import {weatherAt} from '../web/v02/weekend/weather.js';

const venues=Object.keys(COMMUNITY).filter(key=>COMMUNITY[key].leisure);
assert.equal(venues.length,12);
function scene(key,rotation=0,fast=true){
 const {s,sites:[p]}=village({sandbox:true,fast,time:750,buildings:[{key,x:39,z:12,rotation}]});
 for(const [i,r] of s.people.entries()){
   Object.assign(r,{x:37+i,z:18,energy:93,walk:[]});
   for(const k of Object.keys(r.needs))r.needs[k]=91;
 }
 return {s,p};
}
// Every orientation is reachable by both navigation implementations. Half-cell
// paths must end at the actual easel, table, stage or dance mark.
for(const key of venues){
 assert.equal(buildingCategory(PROJECTS[key]),'Community & leisure');
 for(const fast of [false,true])for(let rotation=0;rotation<4;rotation++){
   const {s,p}=scene(key,rotation,fast);
   const places=leisurePlaces(p);
   assert.equal(places.length,capacity(p));
   for(const {target,facing} of places){
     const r=s.people[0],path=route(s,r,target);
     assert(path?.length,key+' '+rotation+' reachable');
     assert(Math.hypot(target.x-facing.x,target.z-facing.z)>.4);
     let from=r;
     for(const to of path){assert(walkSegmentClear(s,from,to),key+' path avoids furniture');from=to;}
     assert(Math.hypot(from.x-target.x,from.z-target.z)<.01);
   }
   if(key==='domino-pavilion')assert(!walkSegmentClear(s,places[0].target,places[1].target),'table blocks shortcuts');
 }
 const {s,p}=scene(key);
 const routeTo=(a,b)=>route(s,a,b);
 assert.equal(reserveLeisure(s,s.people[0],p,()=>null),null);
 s.rain=true;
 assert.equal(!!reserveLeisure(s,s.people[0],p,routeTo),COMMUNITY[key].sheltered);
 s.rain=false;
 assert.match(inviteFriends(s,p),/on the way.*3 game hours/);
 // One requested break shares the venue with autonomous leisure.
 s.people[0].needs.fun=5;
 tick(s,.1);
 assert.equal(s.people[0].needTask.animation,COMMUNITY[key].leisure.animation);
 const here=()=>visitorsAt(s,p);
 assert.equal(here().length,capacity(p),key);
 assert.equal(new Set(here().map(r=>leisureVisit(r).slot)).size,capacity(p));
 assert(here().every(r=>r.needTask),'invited friends come straight away');
 assert.deepEqual(p.guests,here().map(r=>r.id));
 assert(here().every(r=>leisureVisit(r).elapsed===0));
 const loaded=restore(save(s));
 assert(loaded&&invited(loaded,loaded.projects.find(q=>q.id===p.id)));
 assert(loaded.people.every(a=>!leisureVisit(a)),'transient trips replan on load');
 const bad=JSON.parse(save(s));
 bad.projects.find(q=>q.id===p.id).inviteUntil=s.time+4*HOUR;
 assert.equal(restore(JSON.stringify(bad)),null);
 advanceUntil(s,()=>here().every(r=>leisureVisit(r).elapsed>0)&&here().length===capacity(p),{seconds:20,message:key+' arrivals'});
 const r=s.people[0],peer=here().find(a=>leisureVisit(a).slot===(leisureVisit(r).slot^1));
 const before=r.friendships?.[peer.id]||0;
 advance(s,{seconds:11});
 assert(Math.abs(r.friendships[peer.id]-grow(before,feelOf(key).bond))<1e-9);
 assert(Math.abs(peer.friendships[r.id]-grow(before,feelOf(key).bond))<1e-9);
 assert(r.mind.memories.some(m=>m.other===peer.id));
 assert(r.needs.social>91);
 assert(restore(save(s)));
 assert.match(inviteFriends(s,p),/ended/);
 assert(!invited(s,p));
 assert.equal(removeProject(s,p.id,'salvage'),'');
 tick(s,.1);
 assert.equal(here().length,0,'dismantling releases every reservation');
}
{
 const {s,p}=scene('painting-garden');
 const wet=Array.from({length:24*31},(_,i)=>(i+.5)*HOUR).find(time=>weatherAt(s,time).rainMmPerHour>.05);
 assert(wet);
 s.time=wet;
 tick(s,.1);
 assert(s.rain);
 assert.match(inviteFriends(s,p),/rain/);
 assert.equal(visitorsAt(s,p).length,0);
}
for(const key of ['music-gazebo','dance-courtyard']){
 const {s,p}=scene(key);
 assert(eventSites(s,'festa',PROJECTS).includes(p));
 assert.equal(planEvent(s,'festa',{site:p.id,day:0,farms:['beija-flor']},PROJECTS),'');
 assert.match(removeProject(s,p.id,'demolish'),/planned event/);
 assert.match(moveProject(s,p.id,44,18),/planned event/);
 assert(restore(save(s)));
 s.time=8*HOUR;
 tick(s,.1);
 assert.equal(communityVisitors(s).length,4);
 assert(communityVisitors(s).every(v=>v.pose==='dance'));
 advanceUntil(s,()=>visitorsAt(s,p).filter(r=>r.needTask?.kind==='gather'&&r.needTask.elapsed>0).length===capacity(p),{seconds:30,message:key+' festa'});
 assert(restore(save(s)));
 assert.match(removeProject(s,p.id,'salvage'),/event here ends/);
}
{
 const {s,p}=scene('music-gazebo');
 planEvent(s,'festa',{site:p.id,day:1,guests:0},PROJECTS);
 assert(cancelEvent(s,s.community.events[0].id));
 assert.equal(removeProject(s,p.id,'salvage'),'');
}
const preview=createScalePreview(true,'leisure');
assert.equal(new Set(preview.people.map(r=>r.downtime.animation)).size,4);
console.log('PASS leisure seating, rotating buildings, visits, rain, invitations, friendship, saves and festas');