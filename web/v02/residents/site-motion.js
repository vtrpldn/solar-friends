import * as THREE from 'three';
import {box,ball,beam,cylinder} from '../workshop/models.js';
import {plantFeet} from './stride.js';

// Portable work surfaces stay level in the actor's local ground frame.
// Build each kit only for people who actually use it.
export const siteKits=['stir','saw','split','hammer','tighten','braid','weave'];
const tau=Math.PI*2;
function kit(root,action){
  const group=new THREE.Group(), tool=new THREE.Group();
  group.name='site-'+action;
  root.add(group);
  group.add(tool);
  tool.name="implement";
  if(action==='split'){
    cylinder(group,.19,.23,.43,'timber',.18,.215,.58,9);
    cylinder(group,.178,.18,.02,'earth',.18,.438,.58,9);
    for(const side of [-1,1]){
      const piece=box(group,.108,.29,.19,'timberLight',.18+side*.055,.59,.58);
      piece.name=side<0?'left':'right';
      box(piece,.024,.28,.17,'timber',side*.05,0,0);
    }
    beam(tool,[0,0,-.1],[0,0,.34],.043,'timber');
    box(tool,.058,.134,.114,'glass',0,0,.31);
    box(tool,.034,.035,.128,'stone',0,-.076,.31);
    return group;
  }
  if(action==='braid'){
    beam(tool,[-.09,.955,.34],[0,1.13,.355],.02,'earth');
    beam(tool,[.05,.955,.34],[0,1.13,.355],.02,'shirt');
    for(let i=0;i<3;i++){
      const strand=cylinder(group,.017,.017,1,['earth','plaster','shirt'][i],0,0,0,6);
      strand.name='strand'+i;
    }
    for(let i=0;i<4;i++){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.11,.014,5,14),toolMaterial());
      ring.position.set(-.025,.88+i*.018,.34);
      tool.add(ring);
    }
    return group;
  }
  // Narrow trestle, just beyond the toes.
  for(const x of [-.28,.28]){
    for(const z of [.31,.55])box(group,.047,.8,.047,'timber',x,.4,z);
    box(group,.05,.06,.3,'timberLight',x,.33,.43);
  }
  box(group,.72,.06,.36,'timberLight',0,.79,.43);
  if(action==='stir'){
    cylinder(group,.19,.145,.18,'glass',0,.915,.418,12);
    cylinder(group,.188,.19,.018,'tileLight',0,1.008,.418,12);
    for(const side of [-1,1])box(group,.095,.04,.05,'glass',side*.201,.96,.418);
    beam(tool,[0,-.26,0],[0,.105,0],.028,'timber');
    ball(tool,.052,'earth',0,-.222,0,[1,.85,.5],0);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      ball(group,.028,i%2?'leaf':'shirt',Math.sin(a)*.138,1.02,.418+.138*Math.cos(a),[1,.5,1],0);
    }
  }else if(action==='weave'){
    cylinder(group,.17,.105,.19,'earth',0,.92,.423,10);
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      beam(group,[.107*Math.cos(a),.83,.423+.107*Math.sin(a)],[.174*Math.cos(a),1.04,.423+.174*Math.sin(a)],.019,'timber');
    }
    for(let i=0;i<4;i++)cylinder(group,.127+.016*i,.124+.016*i,.014,'plaster',0,.872+i*.043,.423,10);
    box(tool,.29,.014,.028,'shirt',0,0,0);
  }else if(action==='saw'){
    box(group,.92,.078,.16,'earth',-.08,.862,.462);
    box(tool,.018,.09,.45,'stone',0,-.073,.119);
    box(tool,.063,.096,.115,'timber',0,0,-.025);
    for(let i=0;i<8;i++)box(tool,.015,.029,.029,'glass',0,-.115,i*.042).rotation.x=.78;
  }else if(action==='hammer'){
    for(const x of [-.207,.207])box(group,.06,.06,.29,'timber',x,.85,.44);
    for(const z of [.36,.50])box(group,.55,.05,.112,'earth',0,.905,z);
    cylinder(group,.016,.016,.036,'stone',.21,.94,.50,6);
    beam(tool,[0,0,-.085],[0,0,.215],.036,'timber');
    box(tool,.07,.16,.062,'glass',0,0,.2);
  }else{
    box(group,.52,.064,.165,'teal',0,.855,.424);
    box(group,.37,.026,.08,'stone',-.06,.898,.424);
    cylinder(group,.035,.035,.052,'glass',.05,.93,.424,6);
    box(tool,.196,.033,.034,'stone',.098,0,0);
    box(tool,.105,.047,.047,'tile',.166,0,0);
    cylinder(tool,.044,.044,.03,'stone',0,0,0,6);
  }
  return group;
}
let cord;
function toolMaterial(){
  return cord??=new THREE.MeshStandardMaterial({color:0xb98b48,flatShading:true});
}
const xAxis=new THREE.Vector3(1,0,0),up=new THREE.Vector3(0,1,0),v=new THREE.Vector3();
// Reach in the same frame as the tools, compensating for the torso pitch.
function grip(rig,reach,i,x,y,z){
  const h=rig.hips;
  v.set(x,y,z).sub(h.position).applyAxisAngle(xAxis,-h.rotation.x);
  reach(rig.arms[i],v.y,v.z,v.x);
}
function strike(t,lift,peak,impact,end){
  return THREE.MathUtils.smootherstep(t,lift,peak)-THREE.MathUtils.smoothstep(t,peak,impact)+
    .085*(THREE.MathUtils.smoothstep(t,impact,impact+.07)-THREE.MathUtils.smoothstep(t,impact+.07,end));
}
export function poseSite(rig,action,time,reach,scale){
  for(const name of siteKits)if(rig[name])rig[name].visible=false;
  if(!siteKits.includes(action))return;
  const station=rig[action]??=kit(rig.root,action);
  station.visible=true;
  station.scale.setScalar(scale);
  const tool=station.children[0];
  const {hips,head}=rig;
  const phase=time*tau/1.62,beat=time%2.4;
  const lift=action==='split'?strike(beat,.18,1.28,1.62,1.98)
    :action==='hammer'?strike(beat,.04,.52,.69,.94)+strike(beat,.98,1.4,1.56,1.87):0;
  hips.position.set(0,.89-.01*Math.cos(phase),0);
  hips.rotation.x=action==='split' ? .34-.39*lift:.17+.035*Math.sin(phase)-.09*lift;
  plantFeet(rig);
  head.rotation.set(.235+.05*Math.cos(phase)+lift*.15,.11*Math.sin(phase*.5),0);
  if(action==='stir'){
    const x=.077*Math.sin(phase),z=.411+.077*Math.cos(phase);
    tool.rotation.z=-.31;
    tool.position.set(x+.068,1.222,z);
    grip(rig,reach,0,-.222,.96,.418);
    grip(rig,reach,1,tool.position.x,tool.position.y,z);
  }else if(action==='hammer'||action==='split'){
    const split=action==='split';
    const x=(split ? .18:.21)+.1*lift,y=(split ? .824:1.032)+(split ? .58:.31)*lift,z=(split ? .27:.30)-.08*lift;
    tool.position.set(x,y,z);
    tool.rotation.x=-(split?1.65:1.03)*lift;
    grip(rig,reach,0,-.216,split ? .884:.95,split ? .17:.39);
    grip(rig,reach,1,x,y,z);
    if(split){
      const part=THREE.MathUtils.smoothstep(beat,1.6,1.82)-THREE.MathUtils.smoothstep(beat,2.11,2.4);
      for(const side of [-1,1]){
        const wood=station.getObjectByName(side<0?'left':'right');
        wood.position.x=.18+side*(.055+.048*part);
        wood.rotation.z=-side*.26*part;
      }
    }
  }else if(action==='tighten'){
    const turn=.77*Math.sin(phase*1.4);
    tool.position.set(.05,.956,.424);
    tool.rotation.y=turn;
    grip(rig,reach,0,-.165,.941,.388);
    grip(rig,reach,1,.05+.164*Math.cos(turn),.958,.424-.164*Math.sin(turn));
  }else if(action==='saw'){
    const slide=Math.sin(phase*1.8);
    tool.position.set(.204,1+.013*Math.cos(phase*1.8),.324+.117*slide);
    tool.rotation.x=.09;
    grip(rig,reach,0,-.142,.945,.407);
    grip(rig,reach,1,.204,tool.position.y,tool.position.z-.025);
  }else if(action==='weave'){
    const sway=.078*Math.sin(phase);
    tool.position.set(sway,1.068+.027*Math.cos(phase),.357);
    tool.rotation.y=.41*Math.sin(phase);
    for(let i=0;i<2;i++){
      const end=i ? .135:-.135;
      grip(rig,reach,i,sway+end*Math.cos(tool.rotation.y),tool.position.y,.357-end*Math.sin(tool.rotation.y));
    }
  }else{
    const spread=.159+.089*Math.sin(phase),rise=.062*Math.cos(phase);
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      grip(rig,reach,i,side*spread,1.13+side*rise,.355);
    }
    for(let i=0;i<3;i++){
      const strand=station.getObjectByName('strand'+i);
      strand.position.set(0,1.13+(i-1)*.015,.355);
      v.set(2*spread,2*rise,.01*Math.sin(phase+i));
      strand.scale.y=v.length();
      strand.quaternion.setFromUnitVectors(up,v.normalize());
    }
    tool.position.y=.012*Math.sin(phase);
  }
}
