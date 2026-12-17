import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAsset,compactModel,disposeModel} from '../web/v02/library/catalog.js';
import {roadConnections,villageRoad} from '../web/v02/weekend/village-road.js';
import {drapeRoadGeometry} from '../web/v02/weekend/road-surface.js';
import {elevationAt} from '../web/v02/weekend/elevation.js';

const edited=[{terraform:true,vertices:{'60,60':4,'62,60':7,'60,62':2,'62,62':8,'58,60':6,'60,58':7,'58,58':3}}];
const cases=[
  {x:60,z:60,seed:42,pads:edited},
  {x:60,z:60,seed:42,pads:[...edited,{left:62,right:68,top:58,bottom:64,height:5}]},
  ...[42,97,1307].flatMap(seed=>[[-70,50],[60,60],[90,-60],[0,0]].map(([x,z])=>({x,z,seed,pads:[]}))),
];
const ray=new THREE.Raycaster();
let samples=0;
for(const {x,z,seed,pads} of cases) for(let turn=0;turn<4;turn++) {
  const root=compactModel(createAsset('road'));
  root.position.set(x,elevationAt(x,z,seed,pads),z);
  root.rotation.y=turn*Math.PI/2;
  root.traverse(o=>{
    if(!o.isMesh)return;
    const old=o.geometry;
    o.geometry=drapeRoadGeometry(old,root.position,root.rotation.y,seed,pads);
    old.dispose();
  });
  root.updateMatrixWorld(true);
  // Interior samples, not just vertices: old corner-only draping fails here.
  for(let ix=0;ix<13;ix++) for(let iz=0;iz<13;iz++) {
    const wx=x-.99+ix*1.98/12,wz=z-.99+iz*1.98/12;
    const ground=elevationAt(wx,wz,seed,pads);
    ray.set(new THREE.Vector3(wx,ground+2,wz),new THREE.Vector3(0,-1,0));
    const hit=ray.intersectObject(root,true)[0];
    assert(hit,'road surface must cover the whole cell');
    assert(hit.point.y>=ground+.0249,`road clips at ${wx},${wz}, rotation ${turn}: ${hit.point.y-ground}`);
    assert(hit.point.y<=ground+.09,'road must follow the surface rather than float over hills');
    samples++;
  }
  disposeModel(root);
}
// The playable tiles follow terrain independently of the workshop model.
// Complete a T junction, including the inside corner, on an edited hill.
const tiles=[[0,0],[1,0],[-1,0],[0,1]].map(([x,z])=>({x,z,key:'road',work:1}));
const before=roadConnections([...tiles.slice(0,3),{...tiles[3],work:0}],1);
assert.equal(before(0,0),5);
const mask=roadConnections(tiles,1);
assert.equal(mask(0,0),7);
const roads=tiles.map(({x,z})=>{
  const origin=new THREE.Vector3(60+x*2,0,60+z*2);
  origin.y=elevationAt(origin.x,origin.z,42,edited);
  const mesh=villageRoad(origin,mask(x,z),42,edited);
  mesh.position.copy(origin);
  mesh.updateMatrixWorld(true);
  return mesh;
});
function clearance(mesh,x,z){
  const terrain=elevationAt(x,z,42,edited);
  ray.set(new THREE.Vector3(x,terrain+1,z),new THREE.Vector3(0,-1,0));
  const hit=ray.intersectObject(mesh)[0];
  assert(hit,'missing packed earth');
  const y=hit.point.y-terrain;
  assert(y>=.024 && y<.10,'road should sit on the ground: '+y);
  return y;
}
for(const road of roads)for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++)
  clearance(road,road.position.x+i/10,road.position.z+j/10);
for(let i=-9;i<=9;i++){
  const a=clearance(roads[0],60.99999,60+i/10);
  const b=clearance(roads[1],61.00001,60+i/10);
  assert(Math.abs(a-b)<.0001,'crack at junction');
}
assert(clearance(roads[1],62,60)>clearance(roads[1],62,60.5),'raised centre between ruts');
// A cobbled branch meets packed earth at the T. Blend only the exposed
// shoulders, including the inside corners, never the shared centre line.
function opacity(mesh,x,z){
  const {position,color}=mesh.geometry.attributes;
  assert(mesh.material.transparent && color.itemSize===4);
  for(let i=0;i<position.count;i++){
    if(Math.abs(position.getX(i)-x)<1e-5 && Math.abs(position.getZ(i)-z)<1e-5)
      return color.getW(i);
  }
  assert.fail('missing road sample');
}
const branch=villageRoad(roads[1].position,mask(1,0),42,edited,'cobble');
assert.equal(opacity(branch,0,-1),0);
assert.equal(opacity(branch,0,0),1);
assert.equal(opacity(branch,-1,0),1);
const shoulder=opacity(branch,0,-2/3);
assert(shoulder>0 && shoulder<1);
for(let i=-6;i<=6;i++)
  assert.equal(opacity(roads[0],1,i/6),opacity(branch,-1,i/6));
branch.geometry.dispose();
for(const mesh of roads)mesh.geometry.dispose();
// Construction props use the same draping path and must remain finite.
for(const id of ['road-construction-0','road-construction-1']) {
  const root=compactModel(createAsset(id));
  root.traverse(o=>{
    if(!o.isMesh)return;
    const geometry=drapeRoadGeometry(o.geometry,new THREE.Vector3(60,elevationAt(60,60,42,edited),60),0,42,edited);
    assert([...geometry.attributes.position.array].every(Number.isFinite));
    geometry.dispose();
  });
  disposeModel(root);
}
console.log(`PASS: ${samples} road-surface raycasts across hills, edited peaks, graded shoulders and four rotations; construction geometry remains finite.`);
