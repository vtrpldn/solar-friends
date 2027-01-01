import assert from 'node:assert/strict';
import * as THREE from 'three';
import {sizeResident, createResident,animateResident,poseResident,RESIDENT_IDS} from '../web/v02/residents/rig.js';
import {strideTime} from '../web/v02/residents/stride.js';
import {gestureTime,residentAction,turnResident} from '../web/v02/weekend/resident-motion.js';

const identity=new THREE.Quaternion();
const point=new THREE.Vector3(),box=new THREE.Box3(),q=new THREE.Quaternion();
for(const id of RESIDENT_IDS) {
  const actor=createResident(id),{rig}=actor;
  sizeResident(actor); // full size; the game divides a child's steps by their scale
  for(const action of ['walk','carry-walk','duck-walk']) {
    const planted=[null,null],counts=[0,0],lift=[0,0];
    rig.stride=0;
    actor.position.z=0;
    for(let frame=0;frame<420;frame++) {
      // Accelerate, brake and stop without changing the length of a step.
      const travel=frame<400 ? .028*Math.sin(Math.PI*frame/400)**2 : 0;
      const before=rig.stride;
      actor.position.z+=travel;
      poseResident(rig,action,strideTime(rig,action,travel));
      if(!travel)assert.equal(rig.stride,before);
      let floor=Infinity;
      for(const [i,{shoe}] of rig.legs.entries()) {
        const y=box.setFromObject(shoe,true).min.y;
        floor=Math.min(floor,y);
        lift[i]=Math.max(lift[i],y);
        if(Math.abs(y)<1e-6 && Math.abs(shoe.getWorldQuaternion(q).x)<1e-6) {
          shoe.getWorldPosition(point);
          if(planted[i])assert(point.distanceTo(planted[i])<1e-5,id+' slid during '+action);
          else planted[i]=point.clone();
          counts[i]++;
        } else planted[i]=null;
      }
      assert(Math.abs(floor)<1e-6,id+' lost floor contact in '+action);
      if(action==='carry-walk')assert(rig.cargo.getWorldQuaternion(q).angleTo(identity)<1e-6);
    }
    assert(Math.min(...counts)>32 && Math.min(...lift)>.055,'alternate stance and swing');
  }
  // The same quick change can interrupt a sit, reach or gesture on any frame.
  for(const action of ['ground-relax','walk','pickup','carry-walk','put-down','sit','drink','idle']) {
    const start=rig.joints.map(j=>[j.position.clone(),j.quaternion.clone()]);
    animateResident(rig,action,0,0);
    for(const [i,j] of rig.joints.entries()) {
      assert(j.position.distanceTo(start[i][0])<1e-6);
      assert(j.quaternion.angleTo(start[i][1])<1e-6);
    }
    for(let i=1;i<=12;i++)animateResident(rig,action,i/60,1/60);
  }
}
// On ramps, compare the actual tread vertices to the inclined surface.
for(const grade of [-.18,.15]) {
  const actor=createResident('iara');
  for(let n=0;n<150;n++) {
    const time=strideTime(actor.rig,'walk',.02,.02*grade);
    poseResident(actor.rig,'walk',time);
    const slope=actor.rig.grade;
    let low=Infinity;
    for(const {shoe} of actor.rig.legs) {
      const vertices=shoe.geometry.getAttribute('position');
      for(let i=0;i<vertices.count;i++) {
        point.fromBufferAttribute(vertices,i).applyMatrix4(shoe.matrixWorld);
        low=Math.min(low,point.y-slope*point.z);
      }
    }
    assert(Math.abs(low)<1e-5,'the planted heel or toe meets the ramp');
  }
  assert(Math.abs(actor.rig.grade-grade)<1e-5);
}
for(const fps of [30,60,120]) {
  const actor=new THREE.Group();
  actor.rotation.y=Math.PI-.1;
  for(let i=0;i<fps;i++) {
    const old=actor.rotation.y;
    const look=turnResident(actor,-Math.PI+.1,1/fps);
    assert(actor.rotation.y>=old && actor.rotation.y-old<.05 && look>=0,'take the short turn');
  }
  assert(Math.abs(actor.rotation.y-(Math.PI+.1))<.00001);
}
const r={walk:[],unpack:{phase:'fetch',wait:.65}};
assert.equal(residentAction(r),'pickup');
assert(Math.abs(gestureTime(r,'pickup',42,.05,0)-.5)<1e-6);
r.unpack={phase:'carry',wait:0};
r.walk=[{}];
assert.equal(residentAction(r),'carry-walk');
r.walk=[];r.unpack.wait=.4;
assert.equal(residentAction(r),'put-down');
assert.equal(gestureTime(r,'put-down',42,0,0),.5);
const visitor={walk:[],needTask:{kind:'hydration',animation:'eat',elapsed:1,duration:2}};
assert.equal(residentAction(visitor),'drink');
assert.equal(gestureTime(visitor,'drink',42,0,0),2.37);
assert.equal(residentAction({walk:[],action:'service'},{partsPaid:true}),'work');
assert.equal(residentAction({walk:[],action:'produce'},null,{work:2,waterPaid:true},{kind:'garden'}),'water');
console.log('PASS six resident strides, contact, braking, crate balance, interruptions, steering and timed gestures');
