import {festaProps,poseFesta} from './festa-motion.js';
import * as THREE from 'three';
import {beam,box,cylinder,ball} from '../workshop/models.js';
import {plantFeet} from './stride.js';
import {poseSocial} from './social-motion.js';

const {smoothstep:smooth,euclideanModulo:mod}=THREE.MathUtils;
const pi=Math.PI;
const windowed=(t,a,b,c,d)=>smooth(t,a,b)-smooth(t,c,d);
const feet=[new THREE.Vector3(),new THREE.Vector3()];
const tools={
  ...festaProps,
  cadeira(g){
    box(g,.54,.06,.50,'plaster',0,.467,-.025);
    for(const side of [-1,1]){
      for(const z of [-1,1])beam(g,[side*.247,.015,z*.238-.025],[side*.207,.461,z*.184-.025],.056,'plaster');
      beam(g,[side*.23,.47,-.24],[side*.235,1,-.338],.052,'plaster');
      box(g,.05,.044,.41,'plaster',side*.26,.665,-.062);
      beam(g,[side*.22,.47,.12],[side*.26,.67,.12],.035,'plaster');
    }
    for(let i=-2;i<=2;i++)beam(g,[i*.077,.61,-.26],[i*.077,1,-.33],.044,'plaster');
    box(g,.53,.108,.065,'plaster',0,.995,-.334);
  },
  pages(g){
    for(const side of [-1,1]){
      box(g,.16,.025,.204,'tile',side*.079,0,0).rotation.z=side*.2;
      box(g,.145,.018,.188,'plaster',side*.079,.019,0).rotation.z=side*.2;
    }
  },
  deck(g){
    for(const i of [-1,0,1]){
      const card=new THREE.Group();g.add(card);
      card.rotation.z=-i*.31;card.position.set(i*.044,.006-i*i*.01,i*.005);
      box(card,.078,.127,.005,'plaster');
      box(card,.064,.113,.006,'tile',0,0,.002);
      box(card,.024,.024,.008,'plaster',0,0,.003).rotation.z=.785;
    }
  },
  vira(g){
    box(g,.087,.128,.009,'plaster');
    box(g,.032,.032,.012,'tile').rotation.z=.785;
  },
  arco(g){
    for(let i=0;i<10;i++){
      const tip=t=>[.19*Math.sin(t*pi),1.68*t-.68,0];
      beam(g,tip(i/10),tip((i+1)/10),.024,'timber');
    }
    beam(g,[0,-.68,0],[0,1,0],.006,'stone');
    ball(g,.127,'earth',.08,-.13,-.065,[1.1,1,1]);
    cylinder(g,.092,.092,.025,'hair',.08,-.13,-.165).rotation.x=pi/2;
    for(let i=0;i<3;i++)box(g,.03,.035,.03,['teal','plaster','tile'][i],.029+.011*i,.95-.021*i,0);
  },
  stick(g){beam(g,[0,-.06,0],[-.31,.14,0],.012,'timberLight');},
  tambourine(g){
    cylinder(g,.168,.168,.055,'tile',0,0,0,16);
    cylinder(g,.155,.155,.012,'plaster',0,.027,0,16);
    for(let i=0;i<8;i++)cylinder(g,.031,.031,.013,'stone',.17*Math.sin(i*pi/4),0,.17*Math.cos(i*pi/4),8);
  },
  broom(g){
    beam(g,[0,-.96,0],[0,.5,0],.03,'timberLight');
    box(g,.39,.05,.085,'teal',0,-.934,0);
    for(let j=-4;j<=4;j++)box(g,.045,.123,.092,'earth',j*.046,-1.013,0).rotation.z=j*.03;
  },
  towel(g){
    box(g,.433,.46,.028,'teal',0,-.21,0);
    for(const y of [-.32,-.38])box(g,.434,.019,.031,'plaster',0,y,0);
  },
  skewer(g){
    beam(g,[0,0,0],[0,0,.62],.018,'stone');
    for(const [i,m] of ['leaf','tile','timberLight','leaf','tile'].entries())
      box(g,.096,.095,.072,m,0,0,.18+i*.082).rotation.z=i*.7;
  },
  goiaba(g){
    ball(g,.071,'leaf',0,0,0);
    ball(g,.044,'tile',0,.044,.013);
  },
  coffeeTray(g){
    cylinder(g,.167,.158,.02,'timber');
    for(const x of [-.078,.078]){
      cylinder(g,.055,.046,.088,'plaster',x,.052,0);
      cylinder(g,.048,.048,.006,'hair',x,.097,0);
    }
  },
};
export const neighbourhoodProps=Object.keys(tools);
export const chairPose=a=>['cards','slam','chairTalk','chairListen'].includes(a);
export function poseNeighbourhood(rig,a,t,reach){
  const {hips,arms,head}=rig;
  for(const key of neighbourhoodProps)if(rig[key])rig[key].visible=false;
  function show(key,x,y,z,parent=hips){
    if(!rig[key]){
      const item=new THREE.Group();
      item.name=key;
      tools[key](item);
      parent.add(item);
      rig[key]=item;
    }
    const item=rig[key];
    item.visible=true;item.position.set(x,y,z);item.rotation.set(0,0,0);
    return item;
  }
  poseFesta(rig,a,t,reach,show);
  if(a==='trayWalk'||a==='washWalk'){
    const tray=a==='trayWalk';
    const load=show(tray?'coffeeTray':'towel',0,.14,.34);
    load.quaternion.copy(hips.quaternion).invert();
    if(!tray)load.rotateX(-1.4);
    for(let i=0;i<2;i++)reach(arms[i],.105,.341,(i?1:-1)*.166);
    return;
  }
  if(chairPose(a)){
    poseSocial(rig,'sit',t,reach,0);
    const chair=show('cadeira',0,0,0,rig.root);
    const shift=1-smooth(t,0,1.25);
    chair.position.z=-.33*shift;
    hips.position.z=-.20*shift;
    chair.rotation.y=.35*shift;
    if(a==='cards'||a==='slam'){
      const turn=mod(t,7);
      const slap=a==='slam'?windowed(turn,.35,.57,.85,1.53):0;
      const lift=a==='slam'?windowed(t%7,0,.31,.38,.55):0;
      const y=.21+.14*lift-.17*slap,z=.285+.135*slap;
      show('deck',-.118,.20,.275).rotation.x=-.25;
      if(!slap || turn<.64)show('vira',.146,y,z).rotation.x=-1.57*slap;
      head.rotation.x=.24+.13*slap;
      reach(arms[0],.17,.268,-.142);reach(arms[1],y,z,.183);
    }else{
      head.rotation.y=.18*Math.sin(t);
      if(a==='chairTalk')reach(arms[1],.18+.073*Math.sin(t*4),.345,.21+.1*Math.cos(t*2));
    }
    return;
  }
  if(a==='rede'||a==='redeNap'){
    poseSocial(rig,'rest',t,reach,0);
    const lift=1-smooth(t,21,25);
    const book=show('pages',0,.193+.04*lift,.197+.16*lift);
    book.rotation.x=1.57-.86*lift;
    head.rotation.x=.16+.3*lift;
    for(let i=0;i<2;i++)reach(arms[i],book.position.y,book.position.z,(i?1:-1)*.155);
    return;
  }
  const pulse=t*pi/.3, sway=Math.sin(pulse*.5);
  if(['kick','guard','goal','protest','meiaLua','esquiva','wade'].includes(a)){
    const kick=a==='kick'?windowed(t%2,0,.17,.21,.62):0;
    const round=mod(t,3), arc=a==='meiaLua'?windowed(round,.32,.98,1.15,1.94):0;
    const duck=a==='esquiva'?windowed(round,.27,.84,1.26,2.2):0;
    const high=a==='goal'?1:a==='protest'?.54:0;
    const bounce=a==='goal'?.13*Math.max(0,sway):0;
    hips.position.set(-.11*arc+.019*sway+.13*duck,.83-.25*duck+bounce,-.042*arc);
    hips.rotation.z=.34*arc-.43*duck;
    head.rotation.x=.11-.3*high;
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      const splash=a==='wade'?.164*Math.max(0,side*sway):0;
      feet[i].set(.156*side+(i?.38*arc*Math.cos(2.6*(round-.42)):0),
        .065+bounce+splash+(i?.69*arc+.20*kick:0),.055+(i?.62*arc+.48*kick:0));
      arms[i].shoulder.rotation.z=side*(.69+.27*sway+high*1.83+.36*arc);
      arms[i].elbow.rotation.x=-.72+.32*sway;
    }
    plantFeet(rig,feet);return;
  }
  if(a==='swim'){
    hips.position.set(0,.76+.05*sway,0);
    hips.rotation.x=1.07;
    head.rotation.x=-.92;
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      arms[i].shoulder.rotation.z=side*(1.72+1.12*sway);
      arms[i].shoulder.rotation.x=-.64;
      arms[i].elbow.rotation.x=-.69;
      rig.legs[i].hip.rotation.x=.13*side*Math.cos(pulse);
      rig.legs[i].knee.rotation.x=.34+.2*side*sway;
    }
    return;
  }
  if(!['clap','sing','pandeiro','berimbau','sweep','offer','pluck','grill','scrub','peg','unpeg','fold'].includes(a))return;
  hips.position.y=.869+.015*sway;
  head.rotation.x=.13+.055*Math.cos(pulse);
  if(a==='clap'||a==='sing'){
    for(let i=0;i<2;i++)reach(arms[i],.22+.06*sway,.32,(i?1:-1)*(.052+.16*(1-Math.cos(pulse))));
    if(a==='sing')head.rotation.x=-.18+.065*sway;
  }else if(a==='berimbau'){
    show('arco',.144,.17,.323).rotation.z=-.095+.058*sway;
    show('stick',-.174,.087,.328).rotation.z=.23*Math.cos(pulse);
    reach(arms[1],.188,.32,.21);reach(arms[0],.087,.326,-.171);
  }else if(a==='pandeiro'){
    show('tambourine',.055,.14,.342).rotation.z=.16*sway;
    reach(arms[1],.14,.34,.218);reach(arms[0],.22+.14*(1-Math.cos(pulse)),.34,-.02);
  }else if(a==='sweep'){
    const x=.28*Math.sin(t*3);
    hips.position.y=.84;hips.rotation.x=.16;
    show('broom',x*.45,.16,.337).rotation.z=x;
    reach(arms[0],.27,.348,x*.45-.035);reach(arms[1],.008,.342,x*.45+.05);
  }else if(a==='offer'){
    const z=.306+.11*windowed(t,1,3,6,8);
    show('coffeeTray',0,.132,z);
    for(let i=0;i<2;i++)reach(arms[i],.097,z,(i?1:-1)*.149);
  }else if(a==='grill'){
    show('skewer',.168,.133,.345).rotation.z=t*2;
    reach(arms[1],.133,.345,.168);reach(arms[0],.09,.19,-.28);
  }else if(a==='pluck'){
    const pick=windowed(t,0,2,3,4.8),bite=windowed(t,5.2,6.5,8,9);
    const y=.09+.56*pick+.37*bite,z=.32-.1*bite,x=.23-.2*bite;
    reach(arms[1],y,z,x);
    if(t>2.8 && t<8.5)show('goiaba',x,y,z);
  }else{
    const lift=a==='peg'?smooth(t,1,4):a==='unpeg'?1-smooth(t,2,4):0;
    const fold=a==='fold'||a==='scrub';
    const y=fold?.12+.075*Math.sin(t*5):.12+.61*lift;
    const towel=show('towel',0,y,.315);
    towel.rotation.x=fold?-1.26:.09*sway;
    for(let i=0;i<2;i++)reach(arms[i],y,.314,(i?1:-1)*.2);
  }
  plantFeet(rig);
}
