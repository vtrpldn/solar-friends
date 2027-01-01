import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createResident, poseResident, animateResident, RESIDENT_IDS, sizeResident} from '../web/v02/residents/rig.js';

const point=(node,x,y,z)=>node.localToWorld(new Vector3(x,y,z));
const hand=(rig,i)=>point(rig.arms[i].elbow,0,-.25,0);
const near=(p,q,label,tolerance=1e-6)=>assert(p.distanceTo(q)<tolerance,label+' drift '+p.distanceTo(q));

for(const id of RESIDENT_IDS) {
  const actor=createResident(id), {rig}=actor;
  sizeResident(actor); // full size: a child is the same figure, drawn smaller
  actor.position.set(10,.7,-2);
  actor.rotation.y=-1.3;
  // Casting the same movement on a rotated figure must preserve world
  // contacts. The two shoes stay planted through the weight shifts.
  for(const action of ['work','chop','tend','wash','water','pickup','put-down','carry','eat','drink','bathe','pee']) {
    const duration=action==='pickup'||action==='put-down' ? 1 : 6;
    for(let frame=0;frame<=90;frame++) {
      poseResident(rig,action,frame/90*duration);
      for(const {shoe,hip} of rig.legs) {
        near(point(shoe,0,-.065,0),point(actor,hip.position.x,0,.055),id+' '+action+' sole');
      }
    }
  }
  for(const action of ['pickup','put-down','carry','carry-walk']) {
    for(let frame=0;frame<=60;frame++) {
      poseResident(rig,action,frame/60);
      if(!rig.cargo.visible || rig.cargo.scale.x<1) continue;
      const box=rig.cargo;
      near(point(box,0,1,0).sub(point(box,0,0,0)),new Vector3(0,1,0),'level crate');
      for(const i of [0,1])near(hand(rig,i),point(box,(i?1:-1)*.297,.008,-.076),'crate grip');
    }
  }
  for(let frame=0;frame<90;frame++) {
    poseResident(rig,'water',frame/15);
    const {can,stream}=rig;
    if(!stream.visible) continue;
    near(point(stream,0,-.09,.35),point(can,0,.05,.35),'water spout');
    near(point(stream,0,0,.35).sub(point(stream,0,-.1,.35)).normalize(),new Vector3(0,1,0),'vertical stream');
    for(const i of [0,1])near(hand(rig,i),point(can,(i?1:-1)*.138,.036,-.055),'watering can grip');
  }
  for(const [time,index] of [[1,1],[2.8,0]]) {
    poseResident(rig,'tend',time);
    const reach=actor.worldToLocal(hand(rig,index));
    assert(reach.z>.45 && reach.y<.33,'reach over the front of a bed');
  }
  poseResident(rig,'ground-read',2.42);
  assert(point(rig.book,0,0,0).y>point(rig.legs[1].knee,0,0,0).y+.15,'book clears the raised knee');
  poseResident(rig,'drink',2.2);
  assert(rig.bowl.visible);
  near(point(rig.bowl,0,.03,-.12),point(rig.head,0,-.077,.17),'drinking rim',.024);
  for(const i of [0,1])near(hand(rig,i),point(rig.bowl,(i?1:-1)*.102,-.044,0),'two-handed drink');
  poseResident(rig,'eat',1.82);
  near(hand(rig,1),point(rig.head,0,-.077,.17),'bite',.09);
  poseResident(rig,'idle',0);
  assert(!rig.can.visible&&!rig.cargo.visible&&!rig.bowl.visible);
}
console.log('PASS planted work poses, crate grips, garden reach, vertical watering, seated reading and food and drink contacts');

{
  const {rig}=createResident('iara');
  rig.carryTool='wheelbarrow';
  rig.rollDistance=.295*.04;
  let frames=0;
  for(const rise of [-.34,-.17,0,.17,.34]){
    rig.axleRise=rise;
    rig.grade=rise/1.52;
    for(let i=0;i<48;i++){
      animateResident(rig,'carry-walk',.84*i/48,frames++ ? 1/60 : 1);
      assert(rig.barrow.visible && !rig.cargo.visible);
      assert(Math.abs(rig.barrow.position.y-.295-rise)<1e-6,'tyre at ground level');
      assert(Math.abs(rig.barrowWheel.rotation.x-(frames*.04)%(2*Math.PI))<1e-6,'wheel tracks distance');
      for(let j=0;j<2;j++)
        near(hand(rig,j),point(rig.barrowFrame,j ? .32 : -.32,.35,-1.35),'handle grip');
    }
  }
  assert(rig.barrowCargo.visible);
  rig.emptyBarrow=true;
  animateResident(rig,'carry-walk',0,1/60);
  assert(rig.barrow.visible && !rig.barrowCargo.visible && !rig.cargo.visible,'push an empty barrow back to the car');
  rig.emptyBarrow=false;
  rig.rollDistance=0;
  const angle=rig.barrowWheel.rotation.x;
  animateResident(rig,'carry',0,1);
  assert.equal(rig.barrowWheel.rotation.x,angle,'stationary wheel');
  assert(rig.barrowCargo.visible,'next load is visible');
  for(const tool of ['watering-can','produce-crates',null]) {
    rig.carryTool=tool;
    animateResident(rig,'carry-walk',.21,1);
    assert(!rig.barrow.visible && rig.cargo.visible);
    assert(rig.loads[tool||'parcel'].visible);
    assert.equal(Object.values(rig.loads).filter(item=>item.visible).length,1);
    rig.carryTool=null;
    animateResident(rig,'idle',.5,1);
    assert(!rig.cargo.visible && !rig.barrow.visible && rig.loads.parcel.visible,'reset load for other activities');
  }
}
console.log('PASS wheel rotation, grip on slopes and equipment changes');
