import * as THREE from 'three';
import {animalRig,releaseRig} from './fauna-models.js';
import {fauna} from './fauna.js';
import {riverWidth,riverCenter} from './river-layout.js';
import {shoreZ} from './coast-layout.js';
import {elevationAt} from './elevation.js';
import {calendar} from './weather.js';
import {YOUNG,seedGrowth} from './replanting.js';
import {createAsset,compactModel,disposeModel} from '../library/catalog.js';

const groups={fish:4,firefly:5,ant:5,parakeet:2,macaw:2,sandpiper:3,capybara:2,bee:2};
const metres=n=>(n-32)*2;
// Otters and caimans are modelled around the surface they swim in (river.js).
const WATERLINE=.06;
const fireMaterial=new THREE.MeshBasicMaterial({color:0xfffa87});
const lightShape=new THREE.IcosahedronGeometry(.04,1);
export function fieldWildlife(scene,s,buildings,plants,defs){
 const root=new THREE.Group();root.name='Field observations';scene.add(root);
 const actors=[],young=new Map(),seed=s.landSeed;
 const ground=(x,z)=>elevationAt(x,z,s.elevationSeed,s.terrainPads);
 let slot=-1,time=0;
 function refresh(){
  slot=s.nature.slot;
  for(const a of actors){a.rig.light?.removeFromParent();releaseRig(a.rig);}
  actors.length=0;
  const day=calendar(s.time).absoluteDay;
  for(const [site,model] of young)if(!s.nature.seeds.some(k=>k.site===site)){
    model.removeFromParent();disposeModel(model);young.delete(site);
  }
  for(const k of s.nature.seeds){
    const p=s.projects.find(p=>p.id===k.site);
    if(!p)continue;
    let g=young.get(k.site);
    if(!g){
      g=compactModel(createAsset(defs[p.key].asset+'-young-1'));
      const x=metres(p.x)+.52,z=metres(p.z);
      g.position.set(x,ground(x,z),z);young.set(k.site,g);root.add(g);
    }
    // The model is a sapling; the tree stands with its own model once it is a third grown.
    g.scale.setScalar(.28+1.35*Math.min(1,seedGrowth(k,p,day)/YOUNG));
  }
  for(const visit of s.nature.visits){
    const {id}=visit,h=fauna[id].habitat;
    const x=metres(visit.x),z=metres(visit.z);
    const flower=h==='flower'&&plants?.nearbyFlower(x,z);
    const count=groups[id]||1;
    for(let i=0;i<count;i++){
      const rig=animalRig(id);
      rig.root.name=fauna[id].local;
      root.add(rig.root);
      if(id==='firefly'){
        const light=new THREE.Mesh(lightShape,fireMaterial);
        light.position.set(...rig.lantern);rig.root.add(light);rig.light=light;
      }
      actors.push({rig,id,h,x,z,tree:visit.tree,flower,index:i-(count-1)/2,phase:i*1.73+slot*.73,base:rig.root.scale.x});
    }
  }
 }
 function update(dt){
  if(!s.nature)return;
  if(slot!==s.nature.slot)refresh();
  time+=dt;
  for(const a of actors){
   const {rig,id,h,phase,index}=a;
   const o=rig.root,t=time+phase,angle=t*.52;
   let x=a.x,z=a.z,y=0,yaw=angle,tilt=0,roll=0;
   const pace=THREE.MathUtils.smoothstep(Math.sin(t*.78),-.82,.16);
   let walk=pace;
   if(h==='river'){
    const dolphin=id==='boto',fish=id==='fish';
    z+=Math.sin(t*.35)*4.4+index*.34;
    const w=riverWidth(z,seed);
    x=riverCenter(z,seed)+Math.cos(t*.35)*Math.min(w*.38,1.2)+index*.16;
    // Face the local tangent, including turns in a sculpted channel.
    const dz=4.4*Math.cos(t*.35);
    const dx=(riverCenter(z+.3,seed)-riverCenter(z-.3,seed))*dz/.6-Math.min(w*.38,1.2)*Math.sin(t*.35);
    yaw=Math.atan2(dx,dz);
    const jump=Math.max(0,Math.sin(t*1.46)-.66)/.34;
    y=dolphin?-.09+.23*Math.sin(t*1.7):fish?.093+.41*jump:WATERLINE;
    if(fish)tilt=-Math.cos(t*1.46)*jump*1.7;
    if(dolphin)tilt=-.23*Math.cos(t*1.7);
    walk=1;
   }else if(h==='air'||id==='gull'){
    const sea=id==='gull';
    x+=Math.cos(angle)*8;z=sea?shoreZ(x,seed)+2+Math.sin(angle)*2:z+Math.sin(angle)*7+index*1.4;
    yaw=-angle;roll=.23;
    y=(sea?4.2:11+ground(a.x,a.z))+.5*Math.sin(t*1.3);
   }else if(h==='nest'||h==='crown'){
    // Keep the hourly sighting, but a tree can become a stump mid-visit.
    const entry=buildings.get(a.tree);
    const perch=entry?.standingTree?entry.root:null;
    if(a.perch!==perch||a.terrainRevision!==entry?.terrainRevision){
      a.perch=perch;a.terrainRevision=entry?.terrainRevision;
      if(perch)a.top=new THREE.Box3().setFromObject(perch).max.y;
    }
    const sloth=id==='sloth',sway=Math.sin(t*(sloth?.18:.52));
    // The sloth hangs further out, clear of the leaves.
    x+=(sloth?1.2:.83)+sway*.24;z+=sloth?.97:.67;
    y=perch?a.top-(h==='nest'?.46:sloth?.8:.61)+sway*.08:ground(x,z);
    // The sloth hangs from a branch of its own. On the ground it stands on the same claws.
    if(sloth){
     rig.branch.visible=!!perch;
     if(!perch){roll=Math.PI;y+=.75;}
    }
    yaw=.9+sway*.62;walk=sloth?.27:id==='toucan'||h==='nest'?0:.34;
   }else if(h==='flower'||id==='dragonfly'||id==='firefly'){
    const f=a.flower?.plant?.visible?a.flower:null;
    const radius=.24+.73*(1+Math.sin(t*.72));
    if(f){x=f.x;z=f.z;tilt=.16*(1-THREE.MathUtils.smoothstep(Math.sin(t*.72),-.7,.4));}
    x+=Math.cos(t*1.35)*radius;z+=Math.sin(t*1.35)*radius;
    y=(f?ground(x,z)+f.h+.19:ground(x,z)+1.14)+.32*radius+.13*Math.sin(t*3);
    yaw=-t*1.35;tilt+=.18*Math.sin(t*2);
    if(rig.light)rig.light.visible=Math.sin(t*3.2)>.22;
   }else{
    // Slow smoothly for a sniff or a peck, then resume the same track.
    const step=(t-1.13*Math.cos(.78*t))*.39;
    const r=h==='plain'?2.74:id==='ant'?.91:1.19;
    x+=r*Math.cos(step);z+=r*.62*Math.sin(step)+index*(id==='ant'?.12:.75);
    yaw=Math.atan2(-Math.sin(step),.62*Math.cos(step));
    if(h==='bank'){
      const side=Math.sign(a.x-riverCenter(a.z,seed));
      const bank=at=>riverCenter(at,seed)+side*riverWidth(at,seed);
      const dz=.62*r*Math.cos(step);
      x=bank(z)+side*(2.14+.68*Math.cos(step));
      yaw=Math.atan2((bank(z+.3)-bank(z-.3))*dz/.6-side*.68*Math.sin(step),dz);
    }
    if(h==='sea')z=shoreZ(x,seed)-1.85+Math.sin(step)*.91;
    if(id==='ant'){
      const trail=(time+slot*.73)*.61-.36*index;
      x=a.x+1.31*Math.cos(trail);z=a.z+.34*Math.sin(trail);
      yaw=Math.atan2(-1.31*Math.sin(trail),.34*Math.cos(trail));walk=1;
    }
    if(id==='crab')yaw+=Math.PI/2;
    y=ground(x,z);
    if(id==='frog')y+=Math.max(0,Math.sin(t*3))**3*.39;
   }
   rig.pose(t,walk);
   o.position.set(x,y,z);
   o.rotation.set(tilt,yaw,roll,'YXZ');
   o.scale.setScalar(a.base*(1+index*.047));
  }
 }
 return {update,nearby(position){
   let found=null,best=16;
   for(const a of actors){
     const d=position.distanceTo(a.rig.root.position);
     if(d<best){found=a.id;best=d;}
   }
   return found;
 },position(id){return actors.find(a=>a.id===id)?.rig.root.position;}};
}
