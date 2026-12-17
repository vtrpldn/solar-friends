import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {village} from './fixtures.mjs';
import {animateResident,createResident,poseResident} from '../web/v02/residents/rig.js';
import {cargoGrip} from '../web/v02/residents/work-motion.js';
import {equipPier} from '../web/v02/weekend/marine-models.js';

const actor=createResident('iara'),rig=actor.rig;
const world=node=>node.getWorldPosition(new Vector3());
const near=(a,b,message)=>assert(a.distanceTo(b)<.001,message);

// The standing players can sway without skating. Include the seams of
// complete loops and both directions of the domino player's turn.
for (const [action,seconds] of [['paint',6.8],['drum',2.4],['dance',2.4],['dominoes',12]]) {
  poseResident(rig,action,0);
  const shoes=rig.legs.map(leg=>world(leg.shoe));
  const prior=rig.joints.map(joint=>joint.quaternion.clone());
  if(action==='paint') {
    const tip=world(rig.brush.getObjectByName('bristles'));
    assert(rig.palette.children.slice(1).some(dot=>tip.distanceTo(world(dot))<.03),'paintbrush misses the palette');
  }
  for(let frame=1;frame<=Math.round(seconds*60)+1;frame++) {
    poseResident(rig,action,frame/60);
    for(const [i,joint] of rig.joints.entries()) {
      assert(joint.quaternion.angleTo(prior[i])<.14,action+' snapped at '+joint.name);
      prior[i].copy(joint.quaternion);
    }
    if(action!=='dance')for(let i=0;i<2;i++)near(world(rig.legs[i].shoe),shoes[i],action+' foot slid');
  }
}

// Pose the actual crossing both ways on an offset pier. One foot bears
// weight on the deck until the next has landed on the rocking thwart.
const {s,sites:[pier]}=village({buildings:['fishing-pier']});
const root=new Group();
root.position.set(23,0,-15);
const update=equipPier(root,pier.id);
const hull=root.getObjectByName('port-oar').parent;
const voyage=s.people[0].canoe={site:pier.id,at:0,start:0,distance:16,drift:1,castRange:4};
for(const stage of ['board','land']){
  voyage.stage=stage;
  voyage.caught=stage==='land';
  for(let frame=0;frame<=228;frame++){
    const time=frame/60,step=stage==='board'?time/3.8:1-time/3.8;
    update(s,time,1/60,{time});
    animateResident(rig,'idle',time,1/60);
    update.seatResident(actor);
    if(step<.46) {
      const soles=rig.legs.map(leg=>world(leg.shoe).y-.065);
      assert(Math.abs(Math.min(...soles)-.25)<.001,'lost contact with the pier');
    } else if(step>.47 && step<.62) {
      const foot=hull.worldToLocal(world(rig.legs[1].shoe));
      assert(Math.abs(foot.y-.343)<.001,'did not plant on the moving bench');
    } else if(step>.96) {
      for(const leg of rig.legs) {
        const foot=hull.worldToLocal(world(leg.shoe));
        assert(Math.abs(foot.y-.126)<.001,'feet floated above the floorboards');
      }
    }
    if(voyage.caught && step<.6) {
      assert(rig.cargo.visible);
      for(let i=0;i<2;i++) {
        const palm=rig.arms[i].elbow.localToWorld(new Vector3(0,-.25,0));
        near(palm,rig.hips.localToWorld(cargoGrip(rig.cargo,i?1:-1,new Vector3())),'lost the catch while stepping ashore');
      }
    }
  }
}
console.log('PASS smooth leisure loops, weight transfer on the pier, planted feet and carried catch');
