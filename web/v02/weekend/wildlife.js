import * as THREE from 'three';
import {ball,eyes,finish,joint,rod,sheet,sides,skin,tube} from '../library/animal-builder.js';
import {calendar} from './weather.js';
import {elevationAt} from './elevation.js';
import {campLocation} from './simulation.js';
import {settingsFor} from './world-settings.js';

// Visitors are ambient, not livestock: bounded, ephemeral and never saved.
export const WILDLIFE_PALETTES={
 'mata-atlantica':{bird:0x79954a,wing:0x456d43,butterfly:0x6c9fc0},
 amazonia:{bird:0x327e67,wing:0x164767,butterfly:0x49a8dc},
 pantanal:{bird:0xe8ded2,wing:0x334456,butterfly:0xffbc56},
 pampa:{bird:0xbb8058,wing:0x664537,butterfly:0xe3cb8a},
 cerrado:{bird:0xa18b62,wing:0x6b7350,butterfly:0xe0b057},
 caatinga:{bird:0x9c977b,wing:0x667461,butterfly:0xd9c38c},
};
export function createWildlife(scene,state,{random=Math.random,nearbyFlower}={}){
 const root=new THREE.Group();root.name='Occasional wildlife';scene.add(root);
 const palette=WILDLIFE_PALETTES[settingsFor(state.landSeed).biome];
 // One model of each kind is built when first needed. Visitors are copies that share it.
 const templates=new Map();
 function build(butterfly){
  const group=new THREE.Group(),body=joint(group),pivots=[];
  if(butterfly){
   tube(body,[[-.004,-.12,.006,.006],[0,-.04,.016,.017],[.004,.03,.02,.022],[.002,.065,.012,.012]],0x534b38,6);
   ball(body,0x534b38,[0,.004,.078],[.016]);
  }else{
   tube(body,[[0,-.3,.02,.02],[0,-.18,.075,.07],[0,0,.125,.12],[.02,.15,.1,.1],[.05,.23,.07,.075]],({up})=>up<-.5?0xe6dcc2:palette.bird);
   tube(body,[[.05,.2,.07,.075],[.085,.29,.08,.075],[.075,.37,.045,.042]],palette.bird);
   rod(body,0xb9a36d,[0,.07,.36],[0,.055,.46],.026,.004);
   eyes(body,.068,.1,.32,.014);
   sheet(body,palette.wing,[[-.03,0,-.22],[.03,0,-.22],[.1,-.005,-.5],[0,-.005,-.46],[-.1,-.005,-.5]]);
  }
  for(const s of sides){
   const pivot=joint(group,s*(butterfly?.02:.09),0,0);
   if(butterfly){
    rod(body,0x534b38,[s*.008,.012,.085],[s*.045,.05,.15],.003,.002,3);
    skin(pivot,s,palette.butterfly,[[s*.02,0,.015],[s*.05,.004,.08],[s*.2,.012,.15],[s*.27,.014,.12],[s*.22,.01,.01],[s*.03,0,-.01]]);
    skin(pivot,s,palette.butterfly,[[s*.02,0,-.005],[s*.2,.008,-.005],[s*.2,.008,-.1],[s*.13,.004,-.17],[s*.05,.002,-.12]]);
    // A dark tip and an eyespot sit just above and below the wing.
    for(const y of [.018,.005]){
     sheet(pivot,0x392e27,[[s*.19,y,.145],[s*.27,y+.002,.12],[s*.245,y,.065]]);
     sheet(pivot,0x392e27,[[s*.12,y-.004,-.06],[s*.15,y-.004,-.03],[s*.18,y-.004,-.06],[s*.15,y-.004,-.09]]);
    }
   }else{
    const at=(x,z)=>[s*(.07+x),.03+.05*Math.sin(x*4),z];
    skin(pivot,s,palette.bird,[at(0,.09),at(.24,.12),at(.24,.03),at(0,.01)]);
    skin(pivot,s,palette.wing,[at(0,.01),at(.24,.03),at(.24,-.12),at(0,-.13)]);
    skin(pivot,s,palette.wing,[at(.24,.12),at(.46,.07),at(.66,-.06),at(.5,-.13),at(.24,-.12)]);
   }
   pivots.push(group.children.indexOf(pivot));
  }
  return {group:finish(group),pivots};
 }
 function model(butterfly){
  if(!templates.has(butterfly))templates.set(butterfly,build(butterfly));
  const {group:source,pivots}=templates.get(butterfly),group=source.clone(true);
  return {group,wings:pivots.map((at,i)=>({pivot:group.children[at],side:sides[i]}))};
 }
 let time=0,cooldown=8+random()*15,visitors=[];
 function spawn(){
  const {hour}=calendar(state.time);
  if(hour<6||hour>18.5)return;
  const butterfly=random()<.4&&!state.rain,count=butterfly?1+Math.floor(random()*2):2+Math.floor(random()*3);
  const angle=random()*Math.PI*2,dx=Math.cos(angle),dz=Math.sin(angle);
  // Pass through the inhabited vicinity, without congregating at one point.
  const center=campLocation(state)||state.stock;
  const cx=(center.x-32)*2+(random()-.5)*32,cz=(center.z-32)*2+(random()-.5)*32;
  for(let i=0;i<count;i++){
   const rig=model(butterfly);root.add(rig.group);
   const flower=butterfly&&nearbyFlower?.(cx-dz*i*4,cz+dx*i*4);
   visitors.push({...rig,flower,butterfly,age:0,duration:butterfly?24:18,dx,dz,cx:cx-dz*i*1.7,cz:cz+dx*i*1.7,phase:random()*6.28});
  }
 }
 function update(dt){
  if(dt<=0)return;
  time+=dt;cooldown-=dt;
  if(cooldown<=0&&!visitors.length){spawn();cooldown=45+random()*65;}
  for(const v of visitors){
   v.age+=dt;const progress=Math.min(1,v.age/v.duration),travel=(progress-.5)*(v.butterfly?22:100),sway=Math.sin(v.age*(v.butterfly?1.7:.45)+v.phase)*(v.butterfly?1.1:.8);
   // Ease in to a flower, hover, then carry on along the flight path.
   // If the patch is cleared mid-visit, ease back out immediately.
   let x=v.cx+v.dx*travel-v.dz*sway,z=v.cz+v.dz*travel+v.dx*sway;
   let height=(v.butterfly?1.1:9)+Math.sin(v.age*2+v.phase)*.15;
   if(v.flower){
    const f=v.flower;
    if(!f.plant.visible||state.rain)v.leaveAt??=v.age;
    const visit=THREE.MathUtils.smoothstep(progress,.08,.44)*(1-THREE.MathUtils.smoothstep(progress,.55,.92));
    const weight=visit*(1-THREE.MathUtils.smoothstep(v.age-(v.leaveAt??v.age),0,2));
    x+=(f.x+.17*Math.sin(time*3+v.phase)-x)*weight;
    z+=(f.z+.17*Math.cos(time*3+v.phase)-z)*weight;
    height+=(f.h+.16+.06*Math.sin(time*4)-height)*weight;
   }
   v.group.position.set(x,elevationAt(x,z,state.elevationSeed,state.terrainPads)+height,z);
   v.group.rotation.y=Math.atan2(v.dx,v.dz);
   const fade=Math.min(1,progress*8,(1-progress)*8);v.group.scale.setScalar(Math.max(0,fade));
   for(const w of v.wings)w.pivot.rotation.z=w.side*Math.sin(time*(v.butterfly?22:9)+v.phase)*(v.butterfly?1.1:.6);
  }
  visitors=visitors.filter(v=>{if(v.age<v.duration)return true;root.remove(v.group);return false;});
 }
 return {update,get count(){return visitors.length;},dispose(){scene.remove(root);for(const {group} of templates.values())group.traverse(m=>m.geometry?.dispose());visitors=[];}};
}
