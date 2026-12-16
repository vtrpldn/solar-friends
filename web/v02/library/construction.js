import * as THREE from 'three';
import { createCarport } from "./carport.js";
import {box,cylinder,beam} from '../workshop/models.js';
// The same supports and roof pitches as the finished timber shelters, before
// cladding, glass, tiles or furnishings. Keep the kitchen's lower dining lean-to.
export function shelterRafters(g,style,w,d,postHeight) {
  const x=w/2-.12, back=-d/2+.12, front=d/2-.12;
  const rafter=(a,b)=>beam(g,a,b,.12,'timberLight');
  if(['workshop','outdoor-classroom','shed'].includes(style)){
    for(const dx of [-x,0,x])rafter([dx,postHeight(back),back],[dx,postHeight(front),front]);
    return;
  }
  const kitchen=style==='kitchen',end=kitchen?1.3:front;
  for(const dx of [-x,x])beam(g,[dx,2.85,back],[dx,2.85,end],.14,'timber');
  if(kitchen){
    beam(g,[-x,2.85,end],[x,2.85,end],.14,'timber');
    for(const dx of [-x,0,x])rafter([dx,2.9,end],[dx,2.45,front]);
  }
  if(kitchen||style==='reading-room'||style==='community-hall'){
    const span=kitchen?(w+.6-5.6)/2:(w-d)/2,z=kitchen?-1.3:0;
    const h=kitchen?4.15:style==='community-hall'?4.55:4.05;
    for(const side of [-1,1])for(const dz of [back,end])
      rafter([side*x,2.85,dz],[side*span,h,z]);
    beam(g,[-span,h,z],[span,h,z],.14,'timber');
  }else if(style==='warehouse'){
    for(const dx of [-x,0,x])for(const z of [back,end])rafter([dx,2.85,z],[dx,3.95,0]);
    beam(g,[-x,3.95,0],[x,3.95,0],.14,'timber');
  }else{
    const h=2.85+Math.min(1.45,w*.18);
    for(const z of [back,end])for(const dx of [-x,x])rafter([dx,2.85,z],[0,h,z]);
    beam(g,[0,h,back],[0,h,end],.14,'timber');
  }
}

// Continuous stringers support the planks between the piers. The motor bed,
// forward bearing and axle stay put when the temporary wheel is replaced.
export function riverGeneratorBase(g,stage=2){
  for(const x of [-1.15,1.15]){
    for(const z of [-.9,.9]){
      box(g,.32,.65,.32,'stone',x,.325,z);
      if(stage>0)box(g,.14,.65,.14,'timber',x,.85,z);
    }
    if(stage>0)box(g,.14,.16,2,'timber',x,.56,0);
  }
  // River sites stand on the bank, so the lower paddles need a millrace.
  // The trough stops below the full sweep of the wheel, even at the corners.
  box(g,3.8,.08,.9,'stone',0,.04,1.41);
  for(const z of [1.01,1.81])box(g,3.8,.32,.09,'stone',0,.24,z);
  if(stage===0)return;
  for(let i=0;i<8;i++)box(g,2.6,.12,.24,'timberLight',0,.7,-.87+i*.25);
  box(g,.52,.13,.72,'timber',0,.825,-.55);
  box(g,.35,.35,.21,'timber',0,.93,.85);
  const axle=cylinder(g,.1,.1,2.4,'stone',0,1.05,.5,10);
  axle.rotation.x=Math.PI/2;
}

// Homes, functional facilities and the fishing pier supply their own stages.
// These are the remaining catalog assets with bespoke construction geometry.
export function construction(def, stage) {
  if (def.id==='carport') return createCarport(stage);
  const g=new THREE.Group();
  if (def.id==='bridge') {
    for (const z of [-.9,.9]) {
      box(g,12,.25,.12,'timber',0,.26,z);
      for (const x of [-4,0,4]) box(g,.26,.5,.16,'timber',x,.25,z);
      if(stage===1)for(let x=-6;x<=6;x+=2)box(g,.16,1.2,.16,'timber',x,.95,z);
    }
    if(stage===1)for(let i=0;i<24;i++)box(g,.38,.16,1.75,'timberLight',-4.6+i*.4,.42,0);
    return g;
  }
  if (def.id==='water-pump') {
    box(g,1.5,.15,1.4,'stone',0,.075,0);
    if(stage===1){
      beam(g,[-.5,.15,-.5],[-.5,.5,-.5],.12,'teal');
      beam(g,[-.5,.5,-.5],[0,.5,-.5],.12,'teal');
      beam(g,[0,.5,-.5],[0,.5,.65],.12,'teal');
      for(const x of [.25,.55])box(g,.12,.3,.55,'teal',x,.3,0);
    }
    return g;
  }
  if (def.id==='groundwater-well') {
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const stone=box(g,.54,stage?.85:.2,.23,'stone',Math.sin(a)*1.04,stage?.425:.1,Math.cos(a)*1.04);
      stone.rotation.y=a;
    }
    if(stage===1){
      for(const x of [-1.3,1.3])box(g,.18,2.4,.18,'timber',x,1.2,0);
      beam(g,[-1.3,2.35,0],[1.3,2.35,0],.15,'timber');
      for(const z of [-1,1]){
        beam(g,[-1.3,2.35,z],[0,3.1,z],.12,'timberLight');
        beam(g,[0,3.1,z],[1.3,2.35,z],.12,'timberLight');
      }
      for(const x of [-1.3,1.3])beam(g,[x,2.35,-1],[x,2.35,1],.12,'timber');
      beam(g,[0,3.1,-1],[0,3.1,1],.12,'timber');
    }
    return g;
  }
  if (def.id === 'road') {
    for(const x of [-.88,.88]) for(const z of [-.88,.88]) {
      box(g,.055,.38,.055,'timber',x,.19,z);
      box(g,.09,.08,.07,'plaster',x,.33,z);
    }
    for(const z of [-.88,.88]) box(g,1.76,.025,.025,'plaster',0,.23,z);
    if(stage===1) {
      // Scattered aggregate, not a finished road surface.
      for(let i=0;i<9;i++) {
        const stone=cylinder(g,.12,.2,.12,'stone',Math.sin(i*2.4)*.58,.06,Math.cos(i*2.4)*.58,5);
        stone.rotation.y=i;
      }
      box(g,1.3,.035,.3,'earth',0,.025,0);
    }
    return g;
  }
  if(def.id==='streetlight') {
    cylinder(g,.16,.2,.16,'stone',0,.08,0,8);
    if(stage===1){
      cylinder(g,.055,.11,3.5,'teal',0,1.75,0,8);
      beam(g,[0,3.4,0],[.55,3.4,0],.1,'teal');
      beam(g,[0,3.05,0],[.4,3.4,0],.055,'teal');
    }
  }else if(def.id==='hydro') {
    riverGeneratorBase(g,stage);
    if(stage===1){
      // Align the stationary rough wheel with the finished rotor and axle.
      const point=a=>[Math.cos(a)*.85,1.05+Math.sin(a)*.85,1.4];
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        beam(g,point(a),point(a+Math.PI/4),.095,'timber');
        beam(g,[0,1.05,1.4],point(a),.065,'timberLight');
      }
    }
  }else if(def.id==='well'||def.id==='biodigester') {
    // Use the vessel radius, not the full plot with its maintenance clearance.
    const digester=def.id==='biodigester',r=digester?2.2:1.73;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      const mid=(a+b)/2,offset=r*Math.cos(Math.PI/12);
      const block=box(g,2*r*Math.sin(Math.PI/12),.2,.2,'stone',Math.sin(mid)*offset,.1,Math.cos(mid)*offset);
      block.rotation.y=mid;
      if(stage===1){
        if(digester) {
          let previous=[Math.sin(a)*r,.2,Math.cos(a)*r];
          for(let n=1;n<=4;n++){
            const t=n*Math.PI/8,point=[Math.sin(a)*r*Math.cos(t),.2+1.45*Math.sin(t),Math.cos(a)*r*Math.cos(t)];
            beam(g,previous,point,.07,'timber');previous=point;
          }
        }else{
          beam(g,[Math.sin(a)*r,.2,Math.cos(a)*r],[Math.sin(a)*r,1.2,Math.cos(a)*r],.09,'timber');
          beam(g,[Math.sin(a)*r,1.2,Math.cos(a)*r],[Math.sin(b)*r,1.2,Math.cos(b)*r],.09,'timberLight');
        }
      }
    }
    if(digester)for(const x of [-2.4,2.4]){
      const h=stage?.7:.14;
      cylinder(g,.45,.45,h,'stone',x,h/2,1.35);
    }
  }else throw new Error('Missing construction model for '+def.id);
  return g;
}
