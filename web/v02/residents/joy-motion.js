import {MathUtils} from 'three';
import {plantFeet} from './stride.js';
import {poseSocial} from './social-motion.js';

const smooth=MathUtils.smoothstep;
export function poseJoy(rig,a,t,reach){
  const {hips,head,arms,legs}=rig;
  if(a==='saveVolley'){
    const u=smooth(t,17,17.8)-smooth(t,18.1,18.7);
    hips.position.y-=.29*u;hips.rotation.x=.32*u;
    reach(arms[1],.11,.44,.36);plantFeet(rig);return;
  }
  if(a==='skyWatch'){
    hips.position.y=.24;
    hips.rotation.x=-1.46;
    head.rotation.x=.15+.03*Math.sin(t);
    for(const [i,arm] of arms.entries()){
      arm.shoulder.rotation.z=(i?1:-1)*2.03;
      arm.elbow.rotation.x=-1.97;
      legs[i].hip.rotation.x=-.16-(i?.46:0);
      legs[i].knee.rotation.x=i?1.04:.34;
    }
    return;
  }
  if(a==='crossSit'){
    poseSocial(rig,'ground-relax',t,reach,0);
    for(const [i,leg] of legs.entries()){
      leg.hip.rotation.set(-1.89,(i?1:-1)*.89,0,'YXZ');
      leg.knee.rotation.set(.32,(i?-1:1)*2.11,0,'YXZ');
      reach(arms[i],.13,.27,i?.2:-.2);
    }
    return;
  }
  if(!['highFive','pat','tease','miss','grin'].includes(a))return;
  const beat=t%2.4,up=smooth(beat,.1,.85)-smooth(beat,1.11,2.23);
  const snap=up*Math.exp(-((beat-.96)**2)/.018);
  head.rotation.z=.13*up;
  if(a==='highFive'||a==='pat'){
    const tap=a==='pat';
    hips.rotation.x=.09*up;
    head.rotation.x=-.15*up;
    reach(arms[1],.02+up*(tap?.28+.036*Math.sin(beat*15):.51),
      .1+.29*up+.029*snap,.24-(tap?0:.24)*up);
    arms[0].shoulder.rotation.x=.36*up;
  }else if(a==='miss'){
    hips.rotation.x=.21*up;head.rotation.x=.33*up;
    for(const [i,arm] of arms.entries())reach(arm,.06+up*.42,.18,i?.225:-.225);
  }else{
    head.rotation.y=.14*Math.sin(beat*4);
    head.rotation.x=-.13*up;
    hips.rotation.z=-.065*up;
    if(a==='tease')reach(arms[0],.16+.16*up,.17+.21*up,-.14);
  }
  plantFeet(rig);
}
