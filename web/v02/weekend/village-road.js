import * as THREE from 'three';
import {elevationAt} from './elevation.js';
import {roadSwatch,ROAD_REPEAT_METRES} from './road-finishes.js';
import {useGroundLights} from './ground-lights.js';
import {standsOnRoad} from './building-access.js';
import {landWet} from './land-surface.js';

// A completed road faces its neighbours regardless of the placement rotation.
// Include diagonals so that a bend rounds off the inside of the corner.
const directions = [[1,0],[0,1],[-1,0],[0,-1]];
// Furniture stands on the paving. Hide the surface under larger foundations
// and planted beds until the site moves or is removed, preserving its finish.
export function coveredRoadCells(projects, footprint) {
  const covered=new Set();
  if(!projects.some(p=>p.key==='road'))return covered;
  for(const p of projects){
    if(p.natural || p.felled || p.key==='road' || standsOnRoad(p.key))continue;
    const [w,d]=footprint(p);
    for(let x=p.x;x<p.x+w;x++)for(let z=p.z;z<p.z+d;z++)covered.add(x+','+z);
  }
  return covered;
}

export function roadConnections(projects, work) {
  const roads = new Set(projects.filter(p=>p.key==='road' && !p.felled && p.work>=work)
    .map(p=>p.x+','+p.z));
  return (x,z)=>{
    let mask=0;
    for(let i=0;i<4;i++){
      const [dx,dz]=directions[i];
      if(roads.has((x+dx)+','+(z+dz)))mask|=1<<i;
      if(roads.has((x+dx-dz)+','+(z+dz+dx)))mask|=16<<i;
    }
    return mask;
  };
}

const earth = new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,roughness:1});
earth.onBeforeCompile = shader=>{
  useGroundLights(shader);
  shader.uniforms.roadWet=landWet;
  shader.fragmentShader='uniform float roadWet;\n'+shader.fragmentShader.replace(
    '#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.),vec3(.56,.49,.43),roadWet);');
};
const materials=new Map([['earth',earth]]);
function roadMaterial(id){
  if(!materials.has(id)){
    const {pixels,size}=roadSwatch(id);
    const map=new THREE.DataTexture(pixels,size,size);
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.magFilter=THREE.LinearFilter;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=true;
    map.anisotropy=4;
    map.needsUpdate=true;
    const material=new THREE.MeshStandardMaterial({
      vertexColors:true,transparent:true,map,roughness:1,
    });
    material.onBeforeCompile=earth.onBeforeCompile;
    materials.set(id,material);
  }
  return materials.get(id);
}
const noise=(x,z)=>{
  const n=Math.sin(x*73.17+z*117.91)*43758.5453;
  return n-Math.floor(n);
};
const verge=new THREE.Color('#a27c53'), clay=new THREE.Color('#cc9c69');
const gravel=['#c4ac85','#a98863','#e0c599','#96785f'].map(c=>new THREE.Color(c));

export function villageRoad(origin, mask, seed, pads, finish='earth') {
  const paved=finish!=='earth';
  const vertices=[],colors=[];
  const ground=(x,z)=>elevationAt(origin.x+x,origin.z+z,seed,pads)-origin.y;
  function triangle(...points){
    for(const [x,y,z,c,alpha=1] of points){
      vertices.push(x,y,z);
      colors.push(c.r,c.g,c.b,alpha);
    }
  }
  // Distance to the nearest open verge, continuous across shared tile edges.
  function distance(x,z){
    let d=2;
    for(let i=0;i<4;i++){
      const [dx,dz]=directions[i], side=1-dx*x-dz*z;
      if(!(mask&(1<<i)))d=Math.min(d,side);
      if(!(mask&(16<<i)))d=Math.min(d,Math.hypot(side,1+dz*x-dx*z));
    }
    return d;
  }
  // Even subdivision and the same diagonal as the terrain keep every
  // triangle on one terrain facet, even on a freshly graded hillside.
  const steps=12;
  const rows=[];
  for(let j=0;j<=steps;j++){
    const row=[];
    for(let i=0;i<=steps;i++){
      const x=2*i/steps-1,z=2*j/steps-1;
      const d=distance(x,z), fleck=noise(origin.x+x,origin.z+z);
      const rut=Math.max(0,1-Math.abs(d-.5)*6);
      const shoulder=Math.min(1,d/.29);
      const y=.026+.055*Math.min(1,d/.75)-.012*rut+.003*fleck;
      // Let the ground show through an uneven shoulder. World-space flecks
      // keep both sides of a joined edge in sync, even across finishes.
      const alpha=THREE.MathUtils.smoothstep(d,.02+.13*fleck,.44+.33*fleck);
      const color=paved ? new THREE.Color().multiplyScalar(.78+.22*shoulder)
        : verge.clone().lerp(clay,shoulder).multiplyScalar(.94+.12*fleck-.09*rut);
      const point=[x,ground(x,z)+y,z,color,alpha];
      row.push(point);
      if(i&&j){
        const prev=rows[j-1];
        triangle(prev[i-1],row[i-1],prev[i]);
        triangle(prev[i],row[i-1],point);
      }
    }
    rows.push(row);
  }

  // Low facets in the same draw call as the earth. Leave breaks between
  // the stones, and leave the ends of straight runs open to foot traffic.
  function stone(x,z,rx,rz,n,base=.028){
    const c=gravel[Math.floor(n*gravel.length)];
    const ring=[];
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3+n*.4;
      const u=x+rx*Math.cos(angle),v=z+rz*Math.sin(angle);
      ring.push([u,ground(u,v)+base,v,c.clone().multiplyScalar(.62)]);
    }
    // Skip loose stones that would bridge a sharp terrain crease. The road
    // bed itself is already split along every terrain triangle.
    const y=ground(x,z);
    for(let i=0;i<3;i++){
      const mid=(ring[i][1]+ring[i+3][1])/2-base;
      if(Math.abs(mid-y)>.005)return;
    }
    const top=[x,y+.081+n*.008,z,c];
    for(let i=0;i<6;i++)triangle(ring[(i+1)%6],ring[i],top);
  }
  if(!paved)for(let i=0;i<4;i++){
    if(mask&(1<<i))continue;
    const [dx,dz]=directions[i];
    for(let j=0;j<5;j++){
      const t=(j-2)*.38;
      const n=noise(origin.x+dx-t*dz,origin.z+dz+t*dx);
      if(n<.64)continue;
      const side=.60+.30*noise(origin.x+dx+t,origin.z+dz-t+.71);
      const length=.065+.065*n;
      stone(dx*side-dz*t,dz*side+dx*t,dx ? .085 : length,dz ? .085 : length,n);
    }
  }
  if(!paved)for(let k=0;k<8;k++){
    const x=noise(origin.x+k,origin.z+.32)*1.68-.84;
    const z=noise(origin.z+k,origin.x+.47)*1.68-.84;
    const n=noise(x,z);
    if(distance(x,z)>.2)stone(x,z,.035+.055*n,.024+.042*n,n,.045);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  geometry.computeVertexNormals();
  if(paved){
    const uv=[];
    for(let i=0;i<vertices.length;i+=3)
      uv.push((origin.x+vertices[i])/ROAD_REPEAT_METRES,(origin.z+vertices[i+2])/ROAD_REPEAT_METRES);
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  }
  const mesh=new THREE.Mesh(geometry,roadMaterial(finish));
  // Draw before translucent props and placement overlays.
  mesh.renderOrder=-1;
  mesh.receiveShadow=true;
  return mesh;
}
