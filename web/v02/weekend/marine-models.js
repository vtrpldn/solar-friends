import {eyes,finish,joint,sheet,sides,tube} from '../library/animal-builder.js';
import {canoePose} from './canoe.js';
import {poseCanoeResident} from './canoe-rig.js';
import {createCanoeWater} from './canoe-water.js';
import {MOORING} from './sea-lane.js';
import * as THREE from 'three';
import {compactModel} from '../library/catalog.js';
import {createFishingCanoe,createTidalBuoy} from '../library/seashore.js';
import {paintVillageModel} from './painted-village.js';
import {tidalPower} from './marine.js';
import {shoreZ} from './coast-layout.js';

function painted(asset){
  paintVillageModel(asset);
  return compactModel(asset);
}
function line(points,color){
  const geometry=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));
  const l=new THREE.Line(geometry,new THREE.LineBasicMaterial({color}));
  l.userData.ownedMaterial=true;
  return l;
}
function float(color,r){
  const part=new THREE.Mesh(new THREE.IcosahedronGeometry(r,0),new THREE.MeshStandardMaterial({color,flatShading:true}));
  part.userData.ownedMaterial=true;
  return part;
}

// One boat per pier, with the crew still in the main resident layer for
// selection. All local tackle and the rider follow the same hull transform.
export function equipPier(root,id) {
  const boat=painted(createFishingCanoe());
  const tether=line([[.91,.52,3.47],[1.08,.38,3.6],[1.55,.39,3.82]],'#af7d3e');
  const water=createCanoeWater(root),gear=createTackle(boat);
  root.add(boat,tether);
  poseCanoeResident(null,boat);
  let pose;
  function update(s,t,dt,visual){
    const r=s.people.find(r=>r.canoe?.site===id);
    pose=r?canoePose(r.canoe,visual.time):null;
    const wave=t*1.7+id, row=pose?.rowing||0, stroke=pose?.stroke||0;
    const ride=pose?.across||0;
    const boarding=Math.sin(ride*Math.PI);
    const roll=.037*Math.sin(wave+.6)+.014*row*Math.cos(stroke)-.093*boarding;
    const pitch=.019*Math.sin(wave)+.024*row*Math.sin(stroke);
    boat.position.set((pose?.x??MOORING.x)+.028*Math.sin(wave),
      .132+.035*Math.sin(wave)-.021*ride-.025*boarding,
      (pose?.z??MOORING.z)+.062*Math.cos(wave*.63));
    boat.rotation.set(pitch,(pose?.yaw||0)+.027*Math.cos(wave*.63),roll,'YXZ');
    const docked=pose?1-THREE.MathUtils.smoothstep(pose.step,.64,.97):1;
    tether.visible=docked>0;
    if(tether.visible){
      const pos=tether.geometry.attributes.position;
      pos.setXYZ(1,.91+.17*docked,.52-.14*docked,3.47+.13*docked);
      pos.setXYZ(2,.91+(boat.position.x-.36-.91)*docked,
        .52+(boat.position.y+.26-.52)*docked,3.47+(boat.position.z-.22-3.47)*docked);
      pos.needsUpdate=true;
    }
    water(pose);
    if(!r){
      poseCanoeResident(null,boat);
      gear(null);
    }
  }
  const feet=new THREE.Vector3();
  update.seatResident=g=>{
    const p=pose;
    if(!p)return;
    const crossing=Math.sin(pi*p.across);
    const turn=THREE.MathUtils.smoothstep(p.step,0,.25)*(1-p.across);
    // The soles clear the gunwale before the hips settle on the thwart.
    feet.set(0,.278*(1-p.seat),-.04).applyQuaternion(boat.quaternion).add(boat.position);
    g.position.set(p.personX+(feet.x-p.x+.04*Math.sin(p.yaw))*p.across,
      mix(.25,feet.y,p.across),
      p.personZ+(feet.z-p.z+.04*Math.cos(p.yaw))*p.across).add(root.position);
    g.rotation.set(boat.rotation.x*p.across,boat.rotation.y*p.across+turn*1.32,
      boat.rotation.z*p.across-.072*crossing,'YXZ');
    const hands=poseCanoeResident(g,boat,p);
    gear(p,hands);
  };
  return update;
}

const pi=Math.PI;
const mix=THREE.MathUtils.lerp;
const smooth=THREE.MathUtils.smoothstep;

// Dynamic geometry stays allocated between casts. Lines and floats are
// written in boat space, so the rod and hand never separate on a swell.
function strands(group,count,color){
  const geo=new THREE.BufferGeometry();
  const vertices=new THREE.BufferAttribute(new Float32Array(count*6),3);
  geo.setAttribute('position',vertices);
  const mesh=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color}));
  mesh.userData.ownedMaterial=true;
  mesh.frustumCulled=false;
  group.add(mesh);
  return (i,a,b)=>{
    vertices.setXYZ(2*i,a.x,a.y,a.z);
    vertices.setXYZ(2*i+1,b.x,b.y,b.z);
    if(i===count-1)vertices.needsUpdate=true;
  };
}

// A silvery sea fish on its line, seen for a moment before it goes into the boat.
function caughtFish(back){
  const g=joint(new THREE.Group());
  tube(g,[[0,-.2,.012,.022],[0,-.1,.045,.06],[0,.05,.062,.085],[0,.16,.045,.06],[0,.225,.012,.016]],({up})=>up>.3?back:0xdbe3dc,7);
  eyes(g,.05,.012,.165,.012);
  for(const s of sides)sheet(g,0xd9ab52,[[0,0,-.19],[0,s*.022,-.19],[0,s*.1,-.31],[0,0,-.245]]);
  sheet(g,back,[[0,.075,.06],[0,.13,-.02],[0,.05,-.1]]);
  return finish(g);
}
function createTackle(boat){
  const rod=new THREE.Group(),net=new THREE.Group(),catchBox=new THREE.Group();
  boat.add(rod,net,catchBox);
  const cane=new THREE.Mesh(new THREE.CylinderGeometry(.015,.032,1,7),new THREE.MeshStandardMaterial({color:'#d39b43'}));
  cane.userData.ownedMaterial=true;
  const bobber=float('#fb5525',.091),stop=float('#ffebbd',.059);
  rod.add(cane,bobber,stop);
  const thread=strands(rod,2,'#f1ddab');
  const tip=new THREE.Vector3(),mid=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const count=16,rope=strands(net,count*2+2,'#efcf89');
  const floats=Array.from({length:count},(_,i)=>{
    const cork=float(i%2?'#fff1cf':'#ef5023',.072);
    net.add(cork);return cork;
  });
  const knots=floats.map(()=>new THREE.Vector3());
  const rings=strands(net,count,'#8cada4');
  const fish=Array.from({length:3},(_,i)=>{
    const body=caughtFish(i===0?0x5d8f8c:0x8aa8a6);
    catchBox.add(body);
    return body;
  });
  function surface(x,z){
    return .112-boat.position.y+boat.rotation.x*z-boat.rotation.z*x;
  }
  return (p,hands)=>{
    rod.visible=net.visible=catchBox.visible=false;
    if(!p)return;
    const {cast,net:usingNet,time,bite,fishing}=p;
    if(p.caught){
      catchBox.visible=true;
      const pull=p.stage==='haul'?smooth(p.u,.28,.93):1;
      const unload=hands.gather;
      mid.lerpVectors(hands.left,hands.right,.5);
      for(const [i,b] of fish.entries()){
        b.visible=usingNet||i===0;
        const lift=Math.sin(pi*pull);
        const side=(i-1)*.175;
        b.position.set(mix(usingNet?side*3:-.45,side,pull),
          mix(.04,.24,pull)+lift*(.83+.15*i)+.026*Math.sin(time*10+i),
          mix(usingNet?Math.min(2.85,p.range):p.range,-.55,pull)+i*.052);
        b.position.lerp(mid,unload);
        b.position.x-=.46*Math.sin(pi*unload);
        b.rotation.set(lift*(.38*Math.cos(time*10)+.74),i*.35-.4,.06*Math.sin(time*8+i));
        b.scale.setScalar((1-unload)*smooth(pull,0,.1));
      }
    }
    if(fishing<.002)return;
    if(!usingNet){
      rod.visible=true;
      const hand=hands.right,windup=Math.sin(pi*cast);
      // A fixed-length cane pivots from the wrist. The short back swing
      // precedes the flick, and a bite pulls the tip towards the water.
      const angle=.41-.53*windup+.657*cast+.112*bite+.027*Math.sin(time*2);
      tip.set(.134+.042*Math.sin(.83*time),Math.cos(angle),Math.sin(angle))
        .setLength(2.28*fishing).add(hand);
      mid.subVectors(tip,hand);
      cane.scale.y=mid.length();
      cane.quaternion.setFromUnitVectors(up,mid.normalize());
      cane.position.lerpVectors(hand,tip,.5);
      const x=-.45+.04*Math.sin(time*1.63),z=p.range+.036*Math.cos(time*.83);
      bobber.position.set(x,surface(x,z)+.057-.081*bite,z).lerp(hand,1-cast);
      bobber.position.y+=windup*.95;
      stop.position.copy(bobber.position);stop.position.y+=.075;
      bobber.scale.setScalar(fishing);stop.scale.setScalar(fishing);
      mid.lerpVectors(tip,bobber.position,.5);mid.y-=.09+.08*windup;
      thread(0,tip,mid);thread(1,mid,bobber.position);
    }else{
      net.visible=true;
      const span=Math.min(1.52,p.range*.37),radius=span*(.92+.026*Math.cos(time*1.92));
      const center=Math.min(2.85,p.range-radius*.42);
      mid.lerpVectors(hands.left,hands.right,.5);
      for(let i=0;i<count;i++){
        const theta=i*2*pi/count+.09*Math.sin(time*.67);
        const x=radius*Math.sin(theta),z=center+.72*radius*Math.cos(theta);
        const cork=floats[i];
        cork.position.set(x,surface(x,z)+.035+.035*Math.sin(time*2+i)-.048*bite,z)
          .lerp(mid,1-cast);
        cork.position.y+=.63*Math.sin(pi*cast);
        cork.scale.setScalar(fishing);
        knots[i].set(x*.55,surface(x*.55,(z+center)/2)-.013,(z+center)/2).lerp(mid,1-cast);
        knots[i].y+=.46*Math.sin(pi*cast);
      }
      for(let i=0;i<count;i++){
        rope(i,floats[i].position,floats[(i+1)%count].position);
        rope(count+i,floats[i].position,knots[i]);
        rings(i,knots[i],knots[(i+1)%count]);
      }
      rope(2*count,hands.left,floats[10].position);
      rope(2*count+1,hands.right,floats[6].position);
    }
  };
}

// The service building stays on dry ground. Counter-rotate the mooring
// so the turbine always lies seaward, whichever way the door faces.
export function equipGenerator(root,p,seed){
  const z=shoreZ((p.x+1-32)*2,seed)-(p.z+1-32)*2+5;
  const mooring=new THREE.Group(),asset=createTidalBuoy();
  const rotor=asset.getObjectByName('tidal-rotor');
  rotor?.removeFromParent();
  const buoy=painted(asset);
  if(rotor)buoy.add(rotor);
  mooring.rotation.y=-(p.rotation||0)*Math.PI/2;
  mooring.position.y=-root.position.y;
  mooring.add(buoy);
  mooring.add(line([[0,root.position.y+.24,0],[0,.06,z-3],[0,.08,z]],'#51463b'));
  root.add(mooring);
  return (s,t,dt)=>{
    const phase=t*1.92+p.id;
    buoy.position.set(0,.1+.07*Math.sin(phase),z);
    buoy.rotation.set(.042*Math.cos(phase),0,.072*Math.sin(phase+.75));
    if(rotor && s.infrastructure?.nodes[p.id]?.enabled){
      const current=Math.sqrt(tidalPower(s.time)/1.2);
      rotor.rotation.z+=dt*4*current;
    }
  };
}
