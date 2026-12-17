import {terrainNoise} from "./terrain-noise.js";
import {isCoastal,shoreZ} from "./coast-layout.js";
import {createLandSurface,terrainMaterial} from "./land-surface.js";
import {settingsFor,BIOMES} from './world-settings.js';
import { MAP_CELLS, MAP_HALF } from "./map-size.js";
import { riverCenter, riverWidth } from "./river-layout.js";
import { elevationVertex } from "./elevation.js";
import * as THREE from "three";
export function createTerrain(seed = 0, elevationSeed = seed, pads = [], wear = null) {
  const geometry = new THREE.PlaneGeometry(
    MAP_HALF * 2,
    MAP_HALF * 2,
    MAP_CELLS,
    MAP_CELLS,
  );
  geometry.rotateX(-Math.PI / 2);
  const palette=BIOMES[settingsFor(seed).biome].colors;
  const banks = [];
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    points.setY(i, elevationVertex(x, z, elevationSeed, pads));
    banks.push(Math.max(0,Math.abs(x-riverCenter(z,seed))-riverWidth(z,seed)));
  }
  geometry.computeVertexNormals();
  geometry.setAttribute("bankDistance", new THREE.Float32BufferAttribute(banks, 1));
  const surface=createLandSurface();
  const mesh = new THREE.Mesh(
    geometry,
    terrainMaterial(seed,palette,surface,wear),
  );
  mesh.userData.surface=surface;
  mesh.receiveShadow = true;
  return mesh;
}

// Continue the edge vertices into progressively coarser hills. This mesh is
// visual only and stays out of map picking, terrain edits and navigation.
export function walkingHills(ground,seed){
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),ground.material);
  mesh.visible=false;
  let version=-1;
  function rebuild(){
    const positions=[],banks=[],faces=[];
    const base=ground.geometry.attributes.position;
    const rings=[0,2,5,9,15,24,36,54,82,128,165];
    const stride=MAP_CELLS+1;
    for(let side=0;side<4;side++){
      for(const distance of rings){
        for(let i=0;i<=MAP_CELLS;i++){
          const index=[i,i*stride+MAP_CELLS,stride*stride-1-i,(MAP_CELLS-i)*stride][side];
          const scale=1+distance/MAP_HALF;
          const x=base.getX(index)*scale,z=base.getZ(index)*scale;
          const rise=terrainNoise(x/31,z/31,seed)*.85+terrainNoise(x/9,z/9,seed)*.15;
          const coast=isCoastal(seed)?THREE.MathUtils.smoothstep(z-shoreZ(x,seed),-6,0):0;
          const y=base.getY(index)+Math.min(distance,32)*((rise-.24)*.72-coast);
          const n=positions.length/3;
          positions.push(x,y,z);
          banks.push(Math.max(0,Math.abs(x-riverCenter(z,seed))-riverWidth(z,seed)));
          if(distance && i)faces.push(n-stride-1,n-stride,n-1,n-1,n-stride,n);
        }
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute("bankDistance",new THREE.Float32BufferAttribute(banks,1));
    g.setIndex(faces);
    g.computeVertexNormals();
    mesh.geometry.dispose();
    mesh.geometry=g;
    version=base.version;
  }
  return {mesh,show(){
    if(version!==ground.geometry.attributes.position.version)rebuild();
    mesh.visible=true;
  }};
}

export function updateTerrain(mesh, seed, pads) {
  const geometry = mesh.geometry,
    points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++)
    points.setY(i, elevationVertex(points.getX(i), points.getZ(i), seed, pads));
  points.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}
