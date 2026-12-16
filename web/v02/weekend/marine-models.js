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

// Moored boats follow the swell even when fishers are on their way home.
// Only the gear in active use is extended from the end of the boardwalk.
export function equipPier(root,id){
  const boat=painted(createFishingCanoe());
  const tackle=new THREE.Group(),net=new THREE.Group();
  const cord=line([[.06,1.3,3.3],[.28,1.81,4.6],[-.12,1.95,5.94],[-.32,.18,7.12]],'#5a472d');
  const bobber=float('#e75139',.108);
  tackle.add(cord,bobber);
  const corks=[];
  const arc=[];
  for(let i=0;i<=12;i++){
    const a=Math.PI*i/12;
    const x=-.48+Math.cos(a)*1.7,z=5.62+Math.sin(a)*2.53;
    const cork=float(i%3===0?'#d85c34':'#f1cf88',.092);
    cork.position.set(x,0,z);corks.push(cork);net.add(cork);
    arc.push([x,0,z]);
    if(i%2===0)net.add(line([[x,0,z],[0,.3,4.6]],'#976e42'));
  }
  net.add(line(arc,'#72432a'));
  root.add(boat,tackle,net);
  const tether=line([[.91,.52,3.47],[1.08,.38,3.6],[1.55,.39,3.82]],'#af7d3e');
  root.add(tether);
  return (s,t)=>{
    const wave=t*1.7+id;
    boat.position.set(1.91+.035*Math.sin(wave),.122+.054*Math.sin(wave),4.04+.095*Math.cos(wave*.63));
    boat.rotation.set(.022*Math.sin(wave),.055*Math.cos(wave*.63),.045*Math.sin(wave+.6));
    const job=s.operations?.find(o=>o.site===id && !o.done && o.phase==='process');
    const working=job && s.people.some(r=>r.operation===job.id && r.action==='produce');
    tackle.visible=!!working && job.recipe==='line_fish';
    net.visible=!!working && job.recipe==='tide_net';
    if(tackle.visible){
      bobber.position.set(-.32,.145+.047*Math.sin(2*wave),7.12+.19*Math.sin(.75*wave));
      const tip=cord.geometry.attributes.position;
      tip.setXYZ(3,bobber.position.x,bobber.position.y,bobber.position.z);
      tip.needsUpdate=true;
    }
    if(net.visible){
      net.position.y=.147+.036*Math.sin(wave);
      net.scale.x=.96+.04*Math.sin(.84*wave);
      corks.forEach((c,i)=>c.position.y=.035*Math.sin(wave+i*.65));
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
