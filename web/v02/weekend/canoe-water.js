import * as THREE from 'three';
import {MAP_HALF} from './map-size.js';
import {canoeBlade} from './canoe-rig.js';

const {lerp,smoothstep}=THREE.MathUtils;
const sea=.105, interval=.1, lifetime=2.4;
const foam=new THREE.Color('#fff7dc'), wash=new THREE.Color('#68e5d5');
const sides=[-1,1];
// Waterline offsets, from the pointed bow to the shoulders of the wake.
const hull=[[1.64,.04,0],[1.28,.29,.9],[.82,.46,1],[.21,.56,.7],[-.48,.63,.8],[-1.08,.71,1]];

// All the crests, rings and flying droplets share a single dynamic mesh.
export function createCanoeWater(root) {
  const geometry=new THREE.BufferGeometry(), capacity=1024;
  const position=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
  const color=new THREE.BufferAttribute(new Float32Array(capacity*4),4);
  const index=new THREE.BufferAttribute(new Uint16Array(capacity*3),1);
  const normal=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
  for(let i=0;i<capacity;i++)normal.setXYZ(i,0,1,0);
  geometry.setAttribute('normal',normal);
  geometry.setAttribute('position',position.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',color.setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(index.setUsage(THREE.DynamicDrawUsage));
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),9);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({
    transparent:true,vertexColors:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true
  }));
  mesh.name='canoe-wake';
  mesh.userData.ownedMaterial=true;
  mesh.raycast=()=>{};
  mesh.visible=false;
  root.add(mesh);

  let vertices=0,indices=0,start=0;
  function section(x,z,dx,dz,tint,alpha,y=sea) {
    const i=vertices;
    if(i>=capacity)return;
    position.setXYZ(i,x-dx,y,z-dz);
    position.setXYZ(i+1,x+dx,y,z+dz);
    color.setXYZW(i,tint.r,tint.g,tint.b,alpha);
    color.setXYZW(i+1,tint.r,tint.g,tint.b,alpha);
    if(i>start){
      index.setXYZ(indices,i-2,i-1,i);
      index.setXYZ(indices+3,i-1,i+1,i);
      indices+=6;
    }
    vertices+=2;
  }

  const trail=[], ripples=[], blade=new THREE.Vector3();
  let previous, nextSample, immersed=false;
  // Sample contacts in pier space. A crest keeps travelling outwards from
  // where the boat passed, even as the canoe slows down or turns for home.
  function sample(p,time) {
    const t=previous.time===p.time ? 1 : (time-previous.time)/(p.time-previous.time);
    const x=lerp(previous.x,p.x,t), z=lerp(previous.z,p.z,t);
    const yaw=lerp(previous.yaw,p.yaw,t), c=Math.cos(yaw), s=Math.sin(yaw);
    const speed=lerp(previous.speed,p.speed,t);
    if(Math.abs(speed)>.01)trail.push({x,z,c,s,time,speed});
    canoeBlade(1,lerp(previous.stroke,p.stroke,t),lerp(previous.rowing,p.rowing,t),blade);
    const wet=blade.y<-.03;
    if(wet!==immersed){
      for(const side of sides){
        const dx=side*blade.x;
        ripples.push({x:x+c*dx+s*blade.z,z:z-s*dx+c*blade.z,time,side,scale:wet?1:.72});
      }
      immersed=wet;
    }
  }

  function crest(side,tint,p) {
    start=vertices;
    const bright=tint===foam, width=bright ? .042 : .112;
    const opacity=bright ? .86 : .42;
    const dir=Math.sign(p.speed), c=Math.cos(p.yaw)*dir, s=Math.sin(p.yaw)*dir;
    const strength=smoothstep(Math.abs(p.speed),0,1.4);
    if(strength>0){
      for(const [along,beam,taper] of hull){
        const w=width*taper;
        section(p.x+c*side*beam+s*along,p.z-s*side*beam+c*along,
          c*w,-s*w,tint,opacity*taper*strength);
      }
    }
    for(let i=trail.length-1;i>=0;i--){
      const point=trail[i], age=p.time-point.time;
      if(age<.001)continue;
      const fade=1-age/lifetime;
      const curl=Math.sin(point.time*9+side+age*3);
      const beam=side*(.71+age*(.52+.035*curl));
      const along=-1.08-age*.19;
      const d=Math.sign(point.speed);
      const w=width*(1+age*.36)*(.84+.16*curl);
      const a=opacity*fade*smoothstep(Math.abs(point.speed),0,1.4);
      section(point.x+d*(point.c*beam+point.s*along),point.z+d*(-point.s*beam+point.c*along),
        point.c*d*w,-point.s*d*w,tint,bright?a*(.68+.32*curl):a);
    }
  }

  function ring(hit,u) {
    if(u<0||u>=1)return;
    start=vertices;
    const radius=hit.scale*(.10+.76*u), w=.036*(1-.65*u);
    const alpha=.84*(1-u)*smoothstep(u,0,.08);
    for(let i=0;i<=20;i++){
      const a=-Math.PI*i/10, c=Math.cos(a), s=Math.sin(a);
      const ripple=Math.sin(3*a+hit.x+4*u), r=radius*(1+.036*ripple);
      section(hit.x+c*r,hit.z+s*r,c*w,s*w,foam,alpha*(.78+.22*ripple));
    }
  }
  function spray(hit,age) {
    for(let i=0;i<4;i++){
      const flight=.26+i*.046;
      if(age>=flight)continue;
      const a=hit.x+i*2.4, dx=Math.cos(a), dz=Math.sin(a);
      const x=hit.x+(dx+.4*hit.side)*age, z=hit.z+dz*age;
      const y=sea+4.9*age*(flight-age);
      const r=.042*hit.scale*Math.sin(Math.PI*age/flight);
      start=vertices;
      section(x,z+r,0,0,foam,.98,y-r);
      section(x,z,r,0,foam,.98,y);
      section(x,z-r,0,0,foam,.98,y+r);
    }
  }

  function upload(attribute,count) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0,count*attribute.itemSize);
    attribute.needsUpdate=true;
  }
  return p=>{
    if(!p||!previous||p.time<previous.time||p.time-previous.time>lifetime){
      trail.length=ripples.length=0;
      mesh.visible=immersed=false;
      previous=p;
      if(!p)return;
      nextSample=p.time;
    } else if(p.time===previous.time)return;
    while(trail.length&&p.time-trail[0].time>=lifetime)trail.shift();
    while(ripples.length&&p.time-ripples[0].time>=2)ripples.shift();
    // Village time can advance several tenths of a second per video frame.
    for(;nextSample<=p.time;nextSample+=interval)sample(p,nextSample);
    if(p.cast>.95&&(previous.cast<=.95||(p.bite>.15&&previous.bite<=.15))){
      const dx=p.net?0:-.45, range=p.range??4.2;
      const dz=p.net?Math.min(2.85,range-Math.min(1.52,range*.37)*.42):range;
      const c=Math.cos(p.yaw), s=Math.sin(p.yaw);
      const x=p.x+c*dx+s*dz, z=p.z-s*dx+c*dz;
      // A short cast can put the float 40 cm from the edge of the board.
      const scale=Math.min(p.net?1.7:1.16,MAP_HALF-root.position.z-z);
      ripples.push({x,z,time:p.time,scale});
    }
    previous=p;
    vertices=indices=0;
    if(trail.length||p.speed){
      for(const side of sides){
        crest(side,wash,p);
        crest(side,foam,p);
      }
    }
    for(const hit of ripples){
      const age=p.time-hit.time;
      if(hit.side){
        ring(hit,age/1.12);
        if(age<.4)spray(hit,age);
      }else{
        ring(hit,age/1.65);
        ring(hit,(age-.34)/1.65);
      }
    }
    mesh.visible=indices>0;
    if(!mesh.visible)return;
    geometry.setDrawRange(0,indices);
    geometry.boundingSphere.center.set(p.x,sea,p.z);
    upload(position,vertices);
    upload(color,vertices);
    upload(index,indices);
  };
}
