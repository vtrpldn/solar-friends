// Poses use metres relative to the hips. Time is in seconds except for the
// normalized shelf handoff. All curves can be sampled at any time, even paused.
import * as THREE from 'three';
import {pushBarrow,showLoad} from './haul-motion.js';
import {plantFeet} from './stride.js';

const {euclideanModulo:cycle, smoothstep:ease} = THREE.MathUtils;
const pulse = (t, a, b, c, d) => ease(t,a,b)-ease(t,c,d);
const forearmInverse = new THREE.Quaternion();
const offset = new THREE.Vector3();

// Shift weight back over the heels as the knees fold. The same leg solver
// used when walking pins both soles to the ground throughout the movement.
function stance(rig,lean,height=.9,back=0) {
  rig.hips.position.set(0,height,-back);
  rig.hips.rotation.x=lean;
  plantFeet(rig);
}

function bench(rig,time,reach) {
  const {arms,head}=rig;
  // Hold the work with one hand through two presses. Loosen the grip to
  // reposition it, then lean into the next pair of strokes.
  const t=cycle(time,3.3);
  const press=pulse(t,.26,.57,.75,1.14)+pulse(t,1.22,1.48,1.63,2.04);
  const shift=pulse(t,1.94,2.49,2.66,3.26);
  const turn=pulse(t,1.55,2.09,2.5,3.1);
  stance(rig,.13+.105*press-.06*shift,.899-.008*press,.013*press);
  head.rotation.x=.275-.07*press-.11*turn;
  head.rotation.y=.08-.29*turn+.036*Math.sin(time*1.4);
  reach(arms[0],.09+.051*shift,.338-.072*shift,-.126-.09*shift);
  reach(arms[1],.214-.124*press-.05*shift,.304+.088*press-.055*shift,.125+.058*shift);
}

function wash(rig,time,reach) {
  const {arms,head}=rig;
  const rinse=pulse(cycle(time,4.4),2.71,3.23,3.85,4.4);
  const rub=time*7.65, scrub=1-rinse;
  stance(rig,.19+.06*rinse,.899-.005*rinse);
  head.rotation.x=.25-.05*rinse;
  head.rotation.y=.083+.06*Math.sin(time*1.77);
  // Hands rub together, then separate under the tap.
  for(let i=0;i<2;i++) {
    const side=i?1:-1;
    reach(arms[i],.209-.046*rinse+side*.034*Math.sin(rub)*scrub,
      .313+.075*rinse+side*.044*Math.cos(rub)*scrub,
      .048+.021*Math.sin(time*2)+side*(.047+.036*rinse));
  }
}

function tend(rig,time,reach) {
  const {head,arms}=rig;
  const t=cycle(time,4.8);
  const pick=pulse(t,.16,.89,1.21,1.9);
  const pat=pulse(t,2.22,2.75,2.9,3.29)+pulse(t,3.35,3.67,3.83,4.43);
  const change=pulse(t,1.32,2.12,3.68,4.61);
  // Move over the front of the feet. With the torso folded this far,
  // reaching forward in chest space lowers the hand over the bed edge.
  const press=pick+pat;
  stance(rig,.568+.225*press,.561-.099*press,-.028-.039*press);
  head.rotation.x=.307-.034*press;
  head.rotation.y=.314-.635*change;
  reach(arms[0],.217,.268+.211*pat,-.279-.037*pat);
  reach(arms[1],.23-.024*pick,.256+.222*pick,.284+.053*pick);
}

function chop(rig,time) {
  const {arms,head,axe,hips}=rig;
  const t=cycle(time,1.55);
  const lift=pulse(t,.09,.805,.846,1.161);
  const weight=pulse(t,.03,.686,.765,1.127);
  const rebound=pulse(t,1.155,1.255,1.319,1.51);
  stance(rig,.269-.312*weight-.039*rebound,.88+.02*weight+.009*rebound,.05*(1-weight));
  head.rotation.x=.124+.196*weight;
  head.rotation.y=.153;
  // Lead with the body, follow with the wrist. Keep the hatchet outside
  // the brim and the free hand safely back through the downswing.
  arms[0].shoulder.rotation.set(-.25-.28*weight,0,-.21);
  arms[0].elbow.rotation.x=-.75+.22*weight;
  arms[1].shoulder.rotation.set(-.89-1.48*lift-.108*rebound,0,.08+.414*lift);
  arms[1].elbow.rotation.x=-.177-.617*lift;
  axe.quaternion.copy(hips.quaternion).multiply(arms[1].shoulder.quaternion)
    .multiply(arms[1].elbow.quaternion).invert();
  axe.rotateX(1.92-2.372*pulse(t,.17,.836,.905,1.176)-.12*rebound);
}

function water(rig,time,reach) {
  const {head,arms,can,stream,hips}=rig;
  const t=cycle(time,5.9);
  const lift=pulse(t,0,.81,4.6,5.7), pour=pulse(t,.69,1.6,4.07,5.08);
  const x=.073+.068*Math.sin(time*1.54);
  stance(rig,.103+.126*pour,.899-.007*pour);
  head.rotation.x=.198+.032*lift;
  head.rotation.y=x*1.3;
  can.position.set(x,.055+.086*lift,.374+.043*lift);
  can.rotation.x=.026+.59*pour;
  for(let i=0;i<2;i++) {
    offset.set(i ? .138:-.138,.036,-.055).applyQuaternion(can.quaternion).add(can.position);
    reach(arms[i],offset.y,offset.z,offset.x);
  }
  // Align the top of the stream with the moving spout, then let it fall
  // vertically. Keep the stream dry until the can has actually tipped.
  const flow=ease(pour,.38,.91);
  stream.visible=flow>0;
  stream.scale.y=flow*(1.24+.053*Math.sin(time*14));
  stream.rotation.x=-can.rotation.x-hips.rotation.x;
  offset.set(0,-.09*stream.scale.y,.35).applyQuaternion(stream.quaternion);
  stream.position.set(0,.05,.35).sub(offset);
}

export function cargoGrip(cargo,side,out) {
  return out.set(.297*side,.008,-.076).applyQuaternion(cargo.quaternion).add(cargo.position);
}

// The same side grips work while squatting, standing and walking. The crate
// stays level through the torso's counter-rotation and the feet bear its weight.
function carry(rig,action,time,reach) {
  const {arms,hips,head,cargo}=rig;
  let bend=0,grip=1;
  if(action==='pickup'||action==='put-down') {
    const t=action==='pickup'?time:1-time;
    bend=pulse(t,.027,.427,.505,.986);
    grip=ease(t,.02,.365);
    const scale=ease(t,.218,.433);
    cargo.visible=scale>0;
    cargo.scale.setScalar(scale);
    stance(rig,.027+.414*bend,.9-.153*bend,.052*bend);
    head.rotation.x=.09+.154*pulse(t,0,.274,.426,.746)-.115*bend;
  } else if(action==='carry') {
    stance(rig,.027+.012*Math.sin(time*1.9),.898+.0018*Math.sin(time*1.9));
    head.rotation.y=.137*Math.sin(time*.93);
    head.rotation.x=.09+.1*pulse(cycle(time,5.7),2.4,3,3.35,4);
  }
  if(rig.carryTool==='wheelbarrow')return pushBarrow(rig,reach);
  showLoad(rig,action);
  cargo.position.set(0,.14+.046*bend,.42+.095*bend);
  cargo.quaternion.copy(hips.quaternion).invert();
  for(let i=0;i<2;i++) {
    const side=i?1:-1;
    cargoGrip(cargo,side,offset);
    arms[i].shoulder.rotation.set(0,0,0);
    arms[i].elbow.rotation.set(0,0,0);
    reach(arms[i],-.097+grip*(offset.y+.097),.145+grip*(offset.z-.145),offset.x+.054*side*(1-grip));
  }
}

// These props are children of the left elbow. Place them relative to the
// palm, cancelling forearm twist without relying on a world-space traversal.
function hold(prop,arm,x,y,z,pitch) {
  forearmInverse.copy(arm.shoulder.quaternion).multiply(arm.elbow.quaternion).invert();
  prop.position.set(x,y,z).applyQuaternion(forearmInverse);
  prop.position.y-=.25;
  prop.quaternion.copy(forearmInverse);
  prop.rotateX(pitch);
}

function eat(rig,time,reach) {
  const {arms,head,bowl,hips}=rig;
  const t=cycle(time,4.61);
  const scoop=pulse(t,.103,.53,.84,1.42), bite=pulse(t,.85,1.705,1.98,2.8);
  const chew=pulse(t,2.01,2.28,3.6,4.21);
  if(!rig.dining)stance(rig,.049+.058*scoop+.033*bite);
  head.rotation.x=.098+.233*scoop+.05*bite-.09*chew+.021*chew*Math.sin(time*9);
  head.rotation.y=-.07+.193*chew;
  const y=.176+.042*bite;
  reach(arms[0],y-.063,.35,-.148);
  hold(bowl,arms[0],.094,.063,.003,-hips.rotation.x);
  reach(arms[1],.302-.063*scoop+.179*bite+.012*chew,.316+.033*scoop-.084*bite,
    .117-.132*scoop-.094*bite);
}

function drink(rig,time,reach) {
  const {arms,head,bowl}=rig;
  const t=cycle(time,4.74);
  const lift=pulse(t,.18,1.52,2.932,4.387), sip=pulse(t,1.367,2.032,2.57,3.09);
  stance(rig,.046-.044*sip);
  head.rotation.x=.147-.125*lift-.136*sip;
  const y=.158+.31*lift+.084*sip,z=.35-.052*lift;
  const pitch=-.46*sip;
  offset.set(.102,-.044*Math.cos(pitch),-.044*Math.sin(pitch));
  for(let i=0;i<2;i++) reach(arms[i],y+offset.y,z+offset.z,i?offset.x:-offset.x);
  hold(bowl,arms[0],offset.x,-offset.y,-offset.z,pitch);
}

function read(rig,time,reach,seated) {
  const {book,head,arms}=rig;
  const t=cycle(time,9.7);
  const across=pulse(t,1.66,2.427,2.51,3.18);
  const lift=pulse(t,1.19,1.952,2.624,3.317);
  const scan=Math.sin(time*2.23);
  // On grass the right knee is tucked up. Rest the book just above it.
  const y=(seated ? .365 : .196)+.012*Math.sin(time*1.663);
  head.rotation.x=.328+.042*Math.sin(time*.79)-.057*lift;
  head.rotation.y=.095*scan*(1-lift)+.127*lift-.24*across;
  reach(arms[0],y-.044,.327,-.128);
  hold(book,arms[0],.128,.044,.024,-.621);
  reach(arms[1],y-.044+.112*lift,.327-.049*lift,.128-.223*across);
}

function bathe(rig,time,reach) {
  const {head,arms}=rig;
  const t=cycle(time,4.96);
  const rinse=pulse(t,.17,1.37,2.97,4.69);
  stance(rig,.107+.121*rinse,.898);
  head.rotation.x=.096+.136*rinse;
  head.rotation.z=.044*Math.sin(time*2.89);
  for(let i=0;i<2;i++) {
    const side=i?1:-1;
    const scrub=side*Math.sin(time*6.8)*rinse;
    reach(arms[i],.156+.434*rinse+.054*scrub,.35-.124*rinse-.028*scrub,side*(.064+.094*rinse));
  }
}

export function poseWork(rig,action,time,reach) {
  switch(action) {
    case 'work': return bench(rig,time,reach);
    case 'wash': return wash(rig,time,reach);
    case 'tend': return tend(rig,time,reach);
    case 'chop': return chop(rig,time);
    case 'water': return water(rig,time,reach);
    case 'pickup': case 'put-down': case 'carry': case 'carry-walk':
      return carry(rig,action,time,reach);
    case 'eat': return eat(rig,time,reach);
    case 'drink': return drink(rig,time,reach);
    case 'read': case 'ground-read': return read(rig,time,reach,action==='ground-read');
    case 'bathe': return bathe(rig,time,reach);
    case 'pee':
      stance(rig,.063);
      rig.head.rotation.x=.18+.04*Math.sin(time*1.11);
      for(const arm of rig.arms) {
        arm.shoulder.rotation.x=-.119;
        arm.elbow.rotation.x=-.57-.039*Math.sin(time*1.53);
      }
      return;
    case 'toilet': {
      const lean=.157+.056*Math.sin(time*.981);
      rig.hips.position.y=.577;
      rig.hips.rotation.x=lean;
      rig.head.rotation.x=.149+.04*Math.sin(time*1.9);
      for(const leg of rig.legs) {
        leg.hip.rotation.x=-1.424-lean;
        leg.knee.rotation.x=1.424;
      }
      for(let i=0;i<2;i++)reach(rig.arms[i],.155,.317,i ? .167:-.167);
    }
  }
}
