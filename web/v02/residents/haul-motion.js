import * as THREE from 'three';
import {PROPS} from '../library/props.js';
import {box, beam, ball} from '../workshop/models.js';

const build = id => PROPS.find(p=>p.id===id).build();
const point=new THREE.Vector3(), inverse=new THREE.Quaternion();
const tireRadius=.295;
// Keep the original grip spacing on a vented produce crate and on the two
// bent handles of the can. Both use the normal level carry and handoff poses.
function produce() {
  const tray=new THREE.Group();
  box(tray,.55,.035,.4,'timber',0,-.13,0);
  for(const side of [-1,1]) {
    for(const y of [-.085,.023,.126])box(tray,.55,.074,.025,'timberLight',0,y,side*.19);
    for(const z of [-.16,.16])box(tray,.038,.31,.038,'timber',side*.249,.016,z);
    box(tray,.057,.2,.36,'timberLight',side*.26,-.028,0);
  }
  for(let i=0;i<6;i++){
    const x=(i%3-1)*.15,z=i<3?-.082:.082;
    ball(tray,.09,i===2||i===4?'tileLight':'leaf',x,.115,z,[1,1.1,1],0);
    if(i!==2&&i!==4)ball(tray,.068,'leafLight',x+.025,.19,z,[.95,.74,1.08],0);
  }
  return tray;
}
function irrigationCan() {
  const can=build('watering-can');
  can.rotation.y=-Math.PI/2;
  can.position.set(0,-.18,.055);
  for(const side of [-1,1]){
    const a=[-.215,.19,-side*.125], b=[-.215,.19,-side*.295],
      c=[.025,.19,-side*.295], d=[.025,.19,-side*.14];
    beam(can,a,b,.028,'teal');
    beam(can,a,[-.11,.19,-side*.125],.028,'teal');
    beam(can,b,c,.041,'timberLight');
    beam(can,c,d,.028,'teal');
  }
  return can;
}

export function showLoad(rig,action) {
  const tool=rig.carryTool;
  const variant=tool==='watering-can'||tool==='produce-crates'?tool:'parcel';
  // At put-down the loan can already be back in stores. Retain the last
  // visible contents until the hands have opened.
  if ((action==='put-down' && !tool) || variant===(rig.loadVariant||'parcel'))return;
  if(!rig.loads) {
    const parcel=new THREE.Group();
    parcel.add(...rig.cargo.children);
    rig.cargo.add(parcel);
    rig.loads={parcel};
  }
  if(!rig.loads[variant]) {
    const item=variant==='watering-can'?irrigationCan():produce();
    item.name=variant;
    rig.cargo.add(item);
    rig.loads[variant]=item;
  }
  rig.loads[rig.loadVariant||'parcel'].visible=false;
  rig.loads[variant].visible=true;
  rig.loadVariant=variant;
}

// The library model is parked on its stands. Hang the frame and the tyre
// from separate pivots at the axle so lifting the handles never spins the tyre.
function buildBarrow(rig) {
  const axle=new THREE.Group(),frame=new THREE.Group(),wheel=new THREE.Group();
  const body=build('wheelbarrow');
  const tire=body.children.find(m=>m.geometry.type==='TorusGeometry');
  body.position.copy(tire.position).negate();
  tire.position.set(0,0,0);
  wheel.add(tire);
  for(let i=0;i<4;i++) {
    const y=.22*Math.cos(i*Math.PI/4),z=.22*Math.sin(i*Math.PI/4);
    beam(wheel,[0,-y,-z],[0,y,z],.023,'timberLight');
  }
  const parcels=new THREE.Group();
  body.add(parcels);
  for(const side of [-1,1]) {
    box(parcels,.56,.19,.3,'plaster',0,.755,.05+side*.17).rotation.z=side*.075;
    box(parcels,.043,.018,.3,'timber',0,.856,.05+side*.17);
  }
  frame.add(body);
  axle.add(frame,wheel);
  axle.name='wheelbarrow';
  rig.root.add(axle);
  rig.barrow=axle;
  rig.barrowCargo=parcels;
  rig.barrowFrame=frame;
  rig.barrowWheel=wheel;
}

const gripLength=Math.hypot(1.35,.35), restingPitch=Math.atan2(.35,1.35);
export function pushBarrow(rig,reach) {
  if(!rig.barrow)buildBarrow(rig);
  const {hips,arms,barrow,barrowFrame,barrowWheel}=rig;
  rig.cargo.visible=false;
  barrow.visible=true;
  rig.barrowCargo.visible=!rig.emptyBarrow;
  barrow.scale.setScalar(1);
  const rise=rig.axleRise||0;
  // Draw the wheel a little nearer on descents to keep the grips within reach.
  barrow.position.set(0,tireRadius+rise,1.52+.24*Math.min(0,rise));
  barrowWheel.rotation.x=(barrowWheel.rotation.x+(rig.rollDistance||0)/tireRadius)%(Math.PI*2);
  // Keep a gentle elbow bend and let the handles follow just a little of
  // the gait. The tyre stays on the path even as the shoulders sway.
  const lift=.847+.38*(hips.position.y-.84);
  barrowFrame.rotation.x=Math.asin((lift-barrow.position.y)/gripLength)-restingPitch;
  inverse.copy(hips.quaternion).invert();
  for(let i=0;i<2;i++){
    point.set(i ? .32 : -.32,.35,-1.35).applyQuaternion(barrowFrame.quaternion)
      .add(barrow.position).sub(hips.position).applyQuaternion(inverse);
    reach(arms[i],point.y,point.z,point.x);
  }
}
