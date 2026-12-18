import {poseJoy} from './joy-motion.js';
import {MathUtils} from 'three';
import {beam,box,cylinder,ball} from '../workshop/models.js';
import {plantFeet} from './stride.js';

export const hobbyProps={
  bat(g){
    beam(g,[0,-.05,0],[0,.25,0],.045,'timber');
    cylinder(g,.158,.158,.033,'timberLight',0,.269,0,10).rotation.x=Math.PI/2;
    cylinder(g,.126,.126,.037,'teal',0,.269,0,10).rotation.x=Math.PI/2;
  },
  reel(g){cylinder(g,.065,.065,.14,'timberLight').rotation.z=1.57;},
  shell(g){ball(g,.065,'plaster',0,0,0,[1,.55,.89]);},
  notebook(g){
    box(g,.32,.021,.22,'teal');
    box(g,.302,.018,.208,'plaster',0,.019,0);
    for(let i=-2;i<=2;i++)box(g,.015,.043,.015,'hair',-.132,.012,i*.042);
    for(let i=0;i<4;i++)box(g,.15-.014*i,.003,.006,'stone',.01,.029,-.055+i*.025);
  },
  pencil(g){
    beam(g,[0,0,0],[.065,.167,.035],.016,'shirt');
    beam(g,[.065,.167,.035],[.073,.19,.04],.018,'tile');
  },
  cameraBody(g){
    box(g,.246,.145,.093,'hair');
    box(g,.248,.031,.097,'stone',0,.054,0);
    box(g,.08,.053,.08,'hair',0,.082,0);
    box(g,.046,.024,.036,'tile',.081,.077,0);
    for(const [z,r,m] of [[.07,.067,'stone'],[.091,.055,'hair'],[.098,.039,'glass']])
      cylinder(g,r,r,.042,m,0,0,z,10).rotation.x=Math.PI/2;
  },
};

export function poseHobby(rig,action,t,reach,show){
  const {hips,head,arms,legs}=rig;
  const phase=t%8;
  const hold=(a,b,c,d)=>MathUtils.smoothstep(phase,a,b)-MathUtils.smoothstep(phase,c,d);
  if(action==='bat'||action==='batBack'){
    const u=t*Math.PI/.84+(action==='bat'?0:Math.PI);
    const stroke=Math.cos(u),z=.29+.15*stroke,y=.19+.068*Math.sin(u);
    const bat=show('bat',.24,y,z);
    bat.rotation.x=.28+.68*Math.sin(u);
    hips.rotation.y=-.26*Math.sin(u);
    reach(arms[1],y,z,.24);reach(arms[0],.08,.21,-.42);
  }else if(action==='turnRope'||action==='jumpRope'){
    const u=t*5.4;
    if(action==='jumpRope'){
      const h=.27*Math.max(0,Math.cos(u))**2;
      hips.position.y=.824+h;
      for(const [i,leg] of legs.entries()){
        leg.hip.rotation.x=-.38+.27*h;
        leg.knee.rotation.x=.76-.5*h;
        arms[i].shoulder.rotation.z=(i?1:-1)*.48;
      }
      return;
    }
    reach(arms[1],.15-.14*Math.cos(u),.34,.1+.13*Math.sin(u));
  }else if(action==='flyKite'){
    const pull=Math.sin(3*t);
    show('reel',-.12,.14,.31);
    reach(arms[0],.14,.31,-.12);reach(arms[1],.46+pull*.07,.37,.13);
    head.rotation.x=-.5+.06*pull;hips.rotation.x=-.08;
  }else if(action==='counting'){
    for(const [i,arm] of arms.entries())reach(arm,.55,.216,i?.085:-.085);
    head.rotation.x=.16;
  }else if(action==='splash'){
    hips.rotation.x=.32;head.rotation.x=-.21;
    for(const [i,arm] of arms.entries())reach(arm,.11-.25*Math.cos(t*6),.35,i?.18:-.18);
    hips.position.y=.73;
  }else if(action==='skipStone'||action==='launchPlane'){
    const u=action==='skipStone'?t%7:t%14-3;
    const wind=MathUtils.smoothstep(u,0,.77)-MathUtils.smoothstep(u,.8,1.27);
    const flick=MathUtils.smoothstep(u,.78,1.12)-MathUtils.smoothstep(u,1.38,2.4);
    hips.rotation.y=.55*wind-.4*flick;
    reach(arms[1],.15+wind*.28+flick*.2,.13+.34*flick,.25+.2*wind-.21*flick);
  }else if(action==='sandDraw'||action==='shell'){
    const draw=action==='sandDraw';
    hips.position.y=.55;hips.rotation.x=.69;
    reach(arms[1],-.21,.23,.21*Math.sin(3*t));
    if(!draw)show('shell',.21*Math.sin(3*t),-.21,.23);
  }else if(action==='showPage'){
    const lift=MathUtils.smoothstep(t,1.6,2.8)-MathUtils.smoothstep(t,9.8,11);
    const y=.18+.127*lift,z=.295+.098*lift;
    const book=show('notebook',0,y,z);
    book.rotation.x=1.17*lift;
    for(const [i,arm] of arms.entries())reach(arm,y,z,i?.148:-.148);
    head.rotation.x=.34*(1-lift)+.08*Math.sin(t*3);
  }else if(action==='photo'){
    const raise=hold(.6,1.9,4.8,6.2),click=hold(3.6,3.75,3.85,4.05);
    const y=.19+.382*raise-.009*click,z=.36-.096*raise;
    show('cameraBody',0,y,z);
    hips.rotation.y=.19*Math.sin(t*1.1)*raise;
    head.rotation.x=.46*(1-raise);
    reach(arms[0],y-.05,z+.024,-.088);
    reach(arms[1],y+.038-.016*click,z,.108);
  }else if(action==='write'||action==='sketch'){
    const drawing=action==='sketch',pause=hold(4.7,5.55,7.1,7.9);
    const book=show('notebook',-.025,.157+.061*pause,.339);
    book.rotation.x=.38;
    const x=drawing?.056*Math.sin(3*t):-.065*Math.cos(t*Math.PI);
    const z=drawing?.04*Math.cos(5*t):.036*Math.sin(3*t)+.006*Math.sin(32*t);
    const y=book.position.y+.03-z*Math.sin(.38)+pause*.08;
    show('pencil',x,y,.351+z);
    reach(arms[0],book.position.y,.345,-.158);
    reach(arms[1],y+.069,.367+z,x+.033);
    head.rotation.x=.53-.49*pause;
    head.rotation.y=.38*pause*Math.sin(t);
  }else if(action==='mimeBird'||action==='mimeFish'||action==='mimeTree'){
    const flap=Math.sin(5*t),sway=Math.sin(2*t);
    hips.rotation.z=.09*sway;
    head.rotation.y=.35*Math.sin(t*2.4);
    for(const [i,arm] of arms.entries()){
      const side=i?1:-1;
      if(action==='mimeFish')reach(arm,.24+.053*flap,.447,side*.045+.14*sway);
      else{
        arm.shoulder.rotation.z=side*(action==='mimeBird'?1.45+.69*flap:2.52+.12*sway);
        arm.elbow.rotation.x=-.36+.19*flap;
      }
    }
  }else return poseJoy(rig,action,t,reach);
  plantFeet(rig);
}
