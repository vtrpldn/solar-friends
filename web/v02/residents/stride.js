import * as THREE from 'three';

// Lengths are measured from the model's actual pivots. The shoe pivot sits
// forward of the shin, so a straight leg has a small angle at the ankle.
const thigh = .38, shin = Math.hypot(.455,.055);
const ankle = Math.atan2(.055,.455);
const reach = thigh+shin-.0005;
const tau = 2*Math.PI;
const angles = new THREE.Euler(), inverse = new THREE.Quaternion();
const hip = new THREE.Vector3();
const feet = [new THREE.Vector3(),new THREE.Vector3()];

const strides = {
  walk: {length:1.30, seconds:.76, lift:.108, height:.830, bounce:.053},
  'carry-walk': {length:1.10, seconds:.84, lift:.083, height:.839, bounce:.036},
  'duck-walk': {length:.76, seconds:.96, lift:.066, height:.66, bounce:.029},
};

strides.trayWalk=strides.washWalk=strides['carry-walk'];

// A whole cycle is two footfalls. Keep the phase across pace and load changes.
// Only actual motion advances the stride, including braking and short steps.
export function strideTime(rig,action,metres,rise=0) {
  const gait=strides[action];
  // Estimate the grade along the path from successive ground samples.
  // Ease it over a shoe length to avoid snapping at terrain triangle edges.
  if(metres>.00001) {
    const grade=THREE.MathUtils.clamp(rise/metres,-.24,.24);
    rig.grade=THREE.MathUtils.lerp(rig.grade||0,grade,1-Math.exp(-metres*6));
  }
  rig.stride=((rig.stride ?? 0)+metres/gait.length)%1;
  return rig.stride*gait.seconds;
}

function placeLegs({hips,legs},leftPitch=0,rightPitch=0) {
  inverse.copy(hips.quaternion).invert();
  // Allow the pelvis to settle between steps, never stretch a leg to reach
  // the floor. Use the same height for both sockets during double support.
  for(let i=0;i<2;i++) {
    hip.copy(legs[i].hip.position).applyQuaternion(hips.quaternion);
    const dx=feet[i].x-hips.position.x-hip.x, dz=feet[i].z-hips.position.z-hip.z;
    const limit=feet[i].y-hip.y+Math.sqrt(Math.max(0,reach*reach-dx*dx-dz*dz));
    hips.position.y=Math.min(hips.position.y,limit);
  }
  for(let i=0;i<2;i++) {
    const leg=legs[i], target=feet[i];
    hip.copy(leg.hip.position).applyQuaternion(hips.quaternion).add(hips.position);
    const dx=target.x-hip.x, dy=hip.y-target.y, dz=target.z-hip.z;
    const cos=(dx*dx+dy*dy+dz*dz-thigh*thigh-shin*shin)/(2*thigh*shin);
    const bend=Math.acos(THREE.MathUtils.clamp(cos,-1,1));
    const pitch=-Math.atan2(dz,Math.hypot(dx,dy))-Math.atan2(shin*Math.sin(bend),thigh+shin*Math.cos(bend));
    leg.hip.quaternion.setFromEuler(angles.set(pitch,0,Math.atan2(dx,dy),'ZXY')).premultiply(inverse);
    leg.knee.rotation.set(bend+ankle,0,0);
    leg.shoe.quaternion.copy(hips.quaternion).multiply(leg.hip.quaternion).multiply(leg.knee.quaternion).invert();
    leg.shoe.rotateX(i ? rightPitch : leftPitch);
  }
}

// Targets, when provided, are ankle origins in resident coordinates.
export function plantFeet(rig,targets) {
  for(let i=0;i<2;i++) {
    if(targets)feet[i].copy(targets[i]);
    else feet[i].set(rig.legs[i].hip.position.x,.065,.055);
  }
  placeLegs(rig);
}

// Roll from the heel to the toe. Each sole stays fixed relative to the
// road through stance. The swing returns it one stride forward with zero
// relative velocity and acceleration at the two points of contact.
function step(leg,foot,side,phase,gait,grade) {
  const swing=THREE.MathUtils.clamp((phase-.56)/.44,0,1);
  const travel=THREE.MathUtils.smootherstep(swing,0,1);
  const lift=Math.sin(Math.PI*swing)**2;
  const toe=THREE.MathUtils.smoothstep(phase,.43,.66)-THREE.MathUtils.smoothstep(phase,.66,.82);
  const heel=THREE.MathUtils.smoothstep(phase,.8,.97) + 1 - THREE.MathUtils.smoothstep(phase,0,.09);
  const roll=(.34*toe-.16*heel)*gait.length/1.30;
  if(!leg.shoe.geometry.boundingBox)leg.shoe.geometry.computeBoundingBox();
  const box=leg.shoe.geometry.boundingBox;
  const edge=(roll>0?box.max.z:box.min.z)*leg.shoe.scale.z;
  const z=.03+gait.length*(.28-phase+travel);
  const clearance=.065*Math.cos(roll)+edge*Math.sin(roll)+lift*gait.lift;
  const y=grade*z+clearance*Math.sqrt(1+grade*grade);
  foot.set(side*(.097+.018*lift),y,z);
  return roll-Math.atan(grade);
}

export function poseStride(rig,action,time) {
  const gait=strides[action];
  if(!gait)return;
  const {hips,head,legs,arms,grade=0}=rig;
  const cycle=THREE.MathUtils.euclideanModulo(time/gait.seconds,1), phase=cycle*tau;
  const loaded=gait===strides['carry-walk'], low=action==='duck-walk';
  const sway=Math.sin(phase-.22), swing=Math.cos(phase-.26);
  hips.position.set(-(loaded ? .027:.037)*sway,gait.height+gait.bounce*Math.sin(phase)**2,0);
  hips.rotation.set((low ? .37:loaded ? .092:.048)+.012*Math.sin(2*phase-.4)+.30*grade,
    (loaded ? .037:.108)*swing, (loaded ? .019:.035)*sway);
  head.rotation.set(-hips.rotation.x*.72+.018*Math.sin(2*phase-.92),
    -hips.rotation.y*.83, -hips.rotation.z*.79);
  const left=step(legs[0],feet[0],-1,cycle,gait,grade);
  const right=step(legs[1],feet[1],1,(cycle+.5)%1,gait,grade);
  placeLegs(rig,left,right);
  if(!loaded) {
    for(let i=0;i<2;i++) {
      const side=i?1:-1, lead=-side*Math.cos(phase-.39);
      const {shoulder,elbow}=arms[i];
      shoulder.rotation.x=(low?-.33:.12)+(low ? .18:.39)*lead;
      shoulder.rotation.z=side*(.107+.026*Math.sin(phase-.38));
      elbow.rotation.x=(low?-.52:-.34)+.135*lead-.05*Math.sin(phase*2-.55);
      elbow.rotation.z=-side*.082;
    }
  }
}

const point=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
const axis=new THREE.Vector3(), orientation=new THREE.Quaternion();
// Measure the lower edge of either pitching shoe in resident coordinates.
// The ground stays local even on rotated or scaled models.
export function soleHeight({legs,root}) {
  let low=Infinity;
  for(const {shoe} of legs) {
    point.set(0,0,0);
    orientation.identity();
    for(let node=shoe;node!==root;node=node.parent) {
      point.applyQuaternion(node.quaternion).add(node.position);
      orientation.premultiply(node.quaternion);
    }
    if(!shoe.geometry.boundingBox)shoe.geometry.computeBoundingBox();
    const box=shoe.geometry.boundingBox;
    axis.copy(up).applyQuaternion(orientation.invert()).multiply(shoe.scale);
    low=Math.min(low,point.y+axis.x*(axis.x<0?box.max.x:box.min.x)
      +axis.y*(axis.y<0?box.max.y:box.min.y)+axis.z*(axis.z<0?box.max.z:box.min.z));
  }
  return low;
}
