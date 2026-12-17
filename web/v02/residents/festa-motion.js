import * as THREE from 'three';
import {beam,box,cylinder,ball} from '../workshop/models.js';
import {plantFeet} from './stride.js';

const tau=2*Math.PI;
const feet=[new THREE.Vector3(),new THREE.Vector3()];
export const festaProps={
  sombrinha(g){
    cylinder(g,.012,.016,.59,'timber',0,.219,0);
    ball(g,.035,'shirt',0,.536,0);
    const rim=i=>[.397*Math.sin(i*tau/8),.376,.397*Math.cos(i*tau/8)];
    const colors=['#db3537','#ffc331','#14865b','#187bc4'];
    const points=[],rgb=[];
    for(let i=0;i<8;i++){
      points.push(0,.516,0,...rim(i),...rim(i+1));
      const c=new THREE.Color(colors[i%4]);
      for(let v=0;v<3;v++)rgb.push(c.r,c.g,c.b);
      ball(g,.018,'shirt',...rim(i),[1,1,1],0);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    const shade=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true}));
    shade.userData.ownedMaterial=true;
    shade.castShadow=true;
    g.add(shade);
  },
  accordion(g){
    const folds=new THREE.Group();g.add(folds);
    box(folds,.34,.292,.147,'hair');
    for(let i=-4;i<=4;i++)box(folds,.018,.30,.164,'tile',i*.037,0,0);
    for(const sign of [-1,1]){
      const end=new THREE.Group();g.add(end);
      box(end,.141,.321,.18,'teal');
      for(const d of [-1,1])box(end,.15,.018,.19,'shirt',0,d*.15,0);
      if(sign<0){
        for(let j=-5;j<=5;j++){
          box(end,.094,.023,.017,'plaster',0,j*.024,.092);
          if(j%3)box(end,.054,.011,.022,'hair',.023,j*.024+.01,.101);
        }
      }else{
        for(const x of [-.023,.023])for(let j=-3;j<=3;j++)
          ball(end,.012,'plaster',x,j*.034,.095,[1,1,.7],0);
      }
    }
  },
  triangleFrame(g){
    beam(g,[0,0,0],[0,-.082,0],.01,'timber');
    beam(g,[0,-.082,0],[-.136,-.32,0],.017,'stone');
    beam(g,[-.136,-.32,0],[.136,-.32,0],.017,'stone');
    beam(g,[.136,-.32,0],[.022,-.119,0],.017,'stone');
  },
  ferro(g){beam(g,[0,0,0],[.28,-.01,0],.014,'stone');},
  bassDrum(g){
    cylinder(g,.211,.211,.25,'tile',0,0,0,16);
    for(const side of [-1,1]){
      cylinder(g,.223,.223,.03,'teal',0,.123*side,0,16);
      cylinder(g,.21,.21,.013,'plaster',0,.145*side,0,16);
      beam(g,[.14*side,.1,0],[.185*side,.416,-.342],.038,'timber');
    }
    for(let i=0;i<10;i++){
      const a=tau*i/10;
      beam(g,[.213*Math.sin(a),.125,.213*Math.cos(a)],[.213*Math.sin(a+.29),-.125,.213*Math.cos(a+.29)],.012,'shirt');
    }
  },
  maceta(g){
    beam(g,[0,0,0],[.205,0,0],.025,'timber');
    ball(g,.047,'plaster',.205,0,0);
  },
  bacalhau(g){beam(g,[0,0,0],[-.217,0,0],.012,'timberLight');},
};

export function poseFesta(rig,a,t,reach,show){
  const {hips,head,arms}=rig;
  const pulse=t*tau/.6;
  switch(a){
    case 'frevoLeft':case 'frevo':{
      const phase=t*tau/1.12+(a==='frevoLeft'?Math.PI:0);
      const beat=Math.sin(phase);
      const dip=.5-.5*Math.cos(phase/2);
      hips.position.set(-.111*beat,.848-.17*dip+.034*Math.cos(2*phase),0);
      hips.rotation.z=.174*beat;
      head.rotation.z=-.12*beat;
      for(let i=0;i<2;i++){
        const side=i?1:-1;
        const lift=Math.max(0,side*beat)**2;
        feet[i].set(side*(.161-.31*lift),.065+.31*lift,.055+.47*lift);
      }
      const x=.457+.093*Math.cos(phase/2),y=.48+.148*beat;
      const umbrella=show('sombrinha',x,y,.26);
      umbrella.rotation.set(.32*Math.sin(phase/2),phase*1.7,-.67+.26*beat,'ZXY');
      reach(arms[1],y,.26,x);
      reach(arms[0],.15-.21*beat,.195,-.566);
      plantFeet(rig,feet);
      return;
    }
    case 'volley':case 'volleyBack':{
      const phase=t*tau/2.8+(a==='volleyBack'?Math.PI:0);
      const lift=((1+Math.cos(phase-.26))*.5)**5;
      hips.position.y=.82+.065*lift;
      hips.rotation.y=.16*Math.sin(phase);
      head.rotation.x=-.31*Math.sin(phase)**2;
      reach(arms[1],.015+.41*lift,.412,.18);
      reach(arms[0],.105-.09*lift,.20,-.45);
      break;
    }
    case 'sanfona':{
      const g=show('accordion',0,.203,.281);
      const width=.134+.091*(.5-.5*Math.cos(pulse/4));
      g.children[0].scale.x=width/.17;
      for(let i=0;i<2;i++){
        const x=(i?1:-1)*(width+.062);
        g.children[i+1].position.x=x;
        reach(arms[i],.18+.049*Math.sin(pulse+i),.40,x);
      }
      break;
    }
    case 'triangle':{
      const y=.183+.065*Math.sin(2*pulse);
      show('triangleFrame',.111,.428,.326);
      show('ferro',-.183,y,.325).rotation.z=.068*Math.cos(pulse);
      reach(arms[1],.428,.326,.111);
      reach(arms[0],y,.325,-.183);
      break;
    }
    case 'zabumba':{
      show('bassDrum',0,-.026,.355);
      const top=.171+.135*(1-Math.cos(pulse))*.5;
      const bottom=-.128-.05*Math.cos(pulse);
      show('maceta',-.26,top,.344);
      show('bacalhau',.269,bottom,.292);
      reach(arms[0],top,.344,-.26);
      reach(arms[1],bottom,.292,.269);
      break;
    }
    default:return;
  }
  if(a!=='volley' && a!=='volleyBack'){
    hips.position.x=.024*Math.sin(pulse*.5);
    hips.position.y=.87-.013*Math.cos(pulse);
    head.rotation.x=.112+.045*Math.cos(pulse);
  }
  plantFeet(rig);
}
