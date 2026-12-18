import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,save,restoreWithReason,removeProject,moveProject} from '../web/v02/weekend/simulation.js';
import {applySettings,DEFAULT_SETTINGS} from '../web/v02/weekend/world-settings.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {pierRow} from '../web/v02/weekend/marine.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {canPaddle,paddle} from '../web/v02/weekend/canoe.js';
import {shareRitual,tradition} from '../web/v02/weekend/traditions.js';
import {evening,birthdayOf} from '../web/v02/weekend/evenings.js';
import {coastSpot} from '../web/v02/weekend/outings.js';
import {createResident,animateResident} from '../web/v02/residents/rig.js';
import {playScene} from '../web/v02/weekend/play-scene.js';
import {Scene} from 'three';

{
  const {s}=village({time:DAY});
  const [a,b]=s.people;
  const go=()=>shareRitual(s,a,b,'chairs','A quiet chat',null,{x:30,z:25});
  go();go();
  assert.equal(a.rituals[0].count,1);
  s.time+=DAY;go();
  assert(!tradition(s,a,'chairs'));
  s.time+=DAY;
  assert.equal(tradition(s,a,'chairs',b.id).count,2);
  assert(restoreWithReason(save(s)).state);
  s.time+=5*HOUR;assert(!tradition(s,a,'chairs'));
  s.time=birthdayOf(a.id)*DAY+9*HOUR;
  s.rain=false;
  let party;
  evening(s,a,[],kind=>party=kind,()=>null);
  assert.equal(party,'birthday');
  party=null;s.rain=true;
  evening(s,a,[],kind=>party=kind,()=>null);assert(!party);
}
{
  const {s}=village({seed:17,camp:'shade',time:620});
  applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
  ensureNaturalLand(s,PROJECTS);
  const x=30,z=pierRow(x,s.landSeed),p=addSite(s,'fishing-pier',{x,z});
  autoConnectUtilities(s,PROJECTS);
  const [r,b]=s.people;
  for(const person of [r,b]){
    person.energy=95;
    for(const key in person.needs)person.needs[key]=95;
    person.x=x+1;person.z=z+4;
  }
  assert(coastSpot(s,r));
  s.rain=true;assert(!canPaddle(s,r,p));s.rain=false;
  assert(canPaddle(s,r,p));
  paddle(s,r,p);assert(!canPaddle(s,b,p));
  assert(removeProject(s,p.id,'salvage'));
  assert(moveProject(s,p.id,32,z));
  advance(s,{seconds:6});
  assert.equal(r.canoe.stage,'out');
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  const rower=state.people[0];
  const labor=rower.work;
  advanceUntil(state,()=>!rower.canoe,{seconds:160,message:'paddle home'});
  assert.equal(rower.work,labor);
  assert(!rower.cargo && rower.z===z+4);
}
{
  const {s}=village();
  const scene=new Scene(),play=playScene(scene);
  const actors=s.people.map(p=>createResident(p.id));
  for(const [kind,animations] of Object.entries({
    rope:['turnRope','turnRope','jumpRope'],kite:['flyKite','look'],planes:['launchPlane','fold'],
    stones:['skipStone','look'],banho:['splash','swim'],frescobol:['bat','batBack'],
    stars:['skyWatch','crossSit'],shore:['sandDraw','shell'],peteca:['highFive','highFive'],
    charades:['grin','pat','tease','miss'],hiding:['counting','laugh'],meteors:['skyWatch','skyWatch']
  })){
    for(const [i,r] of s.people.entries())r.downtime=i<animations.length?
      {animation:animations[i],circle:kind,kind,place:i,part:i,arrived:true,count:animations.length,remaining:30}:null;
    for(const time of [.21,1.31,4.7,9.48,13.6]){
      for(const [i,pose] of animations.entries()){
        s.people[i].downtime.sharedTime=time;
        animateResident(actors[i].rig,pose,time,.15);
        actors[i].updateMatrixWorld();
        actors[i].traverse(n=>assert(n.matrixWorld.elements.every(Number.isFinite),pose));
      }
      play(s,actors,s.time);
      scene.updateMatrixWorld();
      scene.traverse(n=>assert(n.matrixWorld.elements.every(Number.isFinite),kind));
    }
  }
}
console.log('PASS traditions, birthday context, paddle save and return, games and joint animation');

