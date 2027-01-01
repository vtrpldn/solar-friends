import assert from 'node:assert/strict';
import * as THREE from 'three';
import {sizeResident, createResident,poseResident,RESIDENT_IDS} from '../web/v02/residents/rig.js';
import {interactionSlots,worldAnchor} from '../web/v02/residents/interactions.js';
import {createAsset} from '../web/v02/library/catalog.js';

const palms=rig=>rig.arms.map(({elbow})=>elbow.localToWorld(new THREE.Vector3(0,-.25,0)));
const standing=['idle','look','breathe','chat','listen','laugh','wave','stretch','shoulder-roll','neck-stretch','yawn','play'];

// Use the real curved cloth and rehearsal location, including the offset
// along the hammock. A rigid hat or a pointed shoe can catch the fabric.
const record={asset:'hammock',row:30,column:30,rotation:0};
const {at}=interactionSlots(record,[record])[0], centre=worldAnchor(record,[0,0]);
const hammock=createAsset('hammock');
hammock.position.set(centre[0]-at[0],0,centre[1]-at[1]);
hammock.updateMatrixWorld(true);
const probe=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,1,0));
const point=new THREE.Vector3();
function clearance(rig) {
  let gap=Infinity;
  rig.root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++) {
      point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      probe.ray.origin.set(point.x,0,point.z);
      const surface=probe.intersectObject(hammock,true)[0];
      if(surface)gap=Math.min(gap,point.y-surface.point.y);
    }
  });
  return gap;
}

for(const id of RESIDENT_IDS) {
  const actor=createResident(id),{rig}=actor;
  sizeResident(actor); // full size: a child is the same figure, drawn smaller
  for(const action of [...standing,'sit']) {
    let feet;
    for(let f=0;f<=72;f++) {
      poseResident(rig,action,f/9);
      const soles=rig.legs.map(({shoe})=>shoe.localToWorld(new THREE.Vector3(0,-.065,0)));
      feet??=soles;
      soles.forEach((p,i)=>assert(Math.abs(p.y)<1e-6 && p.distanceTo(feet[i])<1e-6,`${id} ${action} planted feet`));
    }
  }
  poseResident(rig,'wave',.9);
  assert(palms(rig).some(p=>p.y>1.35),'one hand greets near the face');
  poseResident(rig,'wave',1.6);
  assert(palms(rig).every(p=>p.y<.85),'lower the hand before conversation');
  poseResident(rig,'yawn',1.35);
  const mouth=rig.head.localToWorld(new THREE.Vector3(0,-.07,.17));
  const distance=palms(rig)[1].distanceTo(mouth);
  assert(distance>.055 && distance<.1,'a hand covers the mouth without passing through it');

  let closed=Infinity,open=0;
  for(let i=0;i<72;i++) {
    poseResident(rig,'play',i/30);
    const [left,right]=palms(rig), gap=left.distanceTo(right);
    closed=Math.min(closed,gap);
    open=Math.max(open,gap);
  }
  assert(closed>.1 && closed<.13 && open>.5,'hands meet and release when clapping');
  for(let t=0;t<7;t+=.5) {
    poseResident(rig,'rest',t);
    const gap=clearance(rig);
    assert(gap>=-.002 && gap<.035,`${id} rests on the hammock (${gap} m)`);
  }
}
console.log('PASS six residents keep their feet planted, greet, yawn, clap and settle onto the hammock');
