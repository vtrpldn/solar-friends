import * as THREE from 'three';
import {bedLayout} from './cultivation.js';
import {elevationAt} from './elevation.js';

// Shared by the planting plan and the coloured leaves in the map preview.
export const FIELD_TINTS = {
  radish:'#f08aa0', greens:'#badd73', beans:'#84d8b7', corn:'#ffdb66', cassava:'#f1cf9a',
  sweet_potato:'#e89dbb', pumpkin:'#ffa354', cowpea:'#c4adf0',
};

// Local metres start at the corner of the first 2 m cell. Sample the terrain
// once at each grid crossing, shared by the wash, furrows, leaves and rope.
function previewGeometry(s, {x,z,size,rotation}, error, crops) {
  const [cols,rows] = size, w = cols*2, d = rows*2;
  const left = (x-32)*2-1, back = (z-32)*2-1;
  const X = (u,v) => left + (rotation ? v : u);
  const Z = (u,v) => back + (rotation ? w-u : v);
  // A drag beyond the 32-cell limit still gets a bounded red preview.
  const nx = Math.min(32,cols), nz = Math.min(32,rows), dx = w/nx, dz = d/nz;
  const stride = nx+1, heights = new Float32Array(stride*(nz+1));
  for (let j=0; j<=nz; j++) for (let i=0; i<=nx; i++) {
    heights[j*stride+i] = elevationAt(X(dx*i,dz*j), Z(dx*i,dz*j), s.elevationSeed, s.terrainPads);
  }
  function height(u,v) {
    const i = Math.min(nx-1, Math.floor(u/dx)), j = Math.min(nz-1, Math.floor(v/dz));
    const a = j*stride+i, b = a+stride, tx = u/dx-i, tz = v/dz-j;
    return (heights[a]*(1-tx)+heights[a+1]*tx)*(1-tz) + (heights[b]*(1-tx)+heights[b+1]*tx)*tz;
  }

  // One indexed mesh, including translucent and opaque ink. The triangles
  // are appended in paint order so no layer can disappear behind a slope.
  const positions = [], colors = [], indices = [], tint = new THREE.Color();
  let previousColor;
  function vertex(u,v,color,alpha,y=0) {
    const index = positions.length/3;
    positions.push(X(u,v), height(u,v)+.07+y, Z(u,v));
    if (color !== previousColor) {
      tint.set(color);
      previousColor = color;
    }
    colors.push(tint.r,tint.g,tint.b,alpha);
    return index;
  }
  function quad(a,b,c,d) {
    indices.push(a,b,c, a,c,d);
  }
  function strip(x,z,width,depth,color,alpha) {
    quad(vertex(x,z,color,alpha), vertex(x+width,z,color,alpha),
      vertex(x+width,z+depth,color,alpha), vertex(x,z+depth,color,alpha));
  }
  function disc(x,z,r,color,y) {
    const centre = vertex(x,z,color,1,y);
    for (let i=0; i<12; i++) {
      const angle = i*Math.PI/6;
      const next = vertex(x+r*Math.cos(angle), z+r*Math.sin(angle), color,1,y);
      if (i) indices.push(centre,next-1,next);
    }
    indices.push(centre,centre+12,centre+1);
  }

  const first = cols===1 && rows===1 && !error;
  const ink = error ? '#722d29' : '#433420';
  const string = error ? '#ff8163' : '#ffedaa';
  const accent = error ? '#ed5638' : '#ffc053';
  for (let j=0; j<nz; j++) for (let i=0; i<nx; i++) {
    strip(i*dx,j*dz,dx,dz,error ? '#fb502d' : '#ffe2a6',error ? .33 : .19);
  }
  if (!error) {
    const beds = bedLayout({key:'field',fieldSize:size});
    beds.forEach((bed,index) => {
      const u = bed.x+w/2, v = bed.z+d/2;
      const color = FIELD_TINTS[crops[index]] || FIELD_TINTS.greens;
      strip(u-bed.w/2,v-bed.d/2+.03,bed.w,bed.d-.06,ink,.65);
      strip(u-bed.w/2+.08,v-bed.d/2+.12,bed.w-.16,bed.d-.24,color,.28);
      // Pairs of folded leaves pin each crop to its bed, even before sowing.
      strip(u-.045,v+.1,.09,.48,color,1);
      for (const side of [-1,1]) {
        const base = vertex(u,v+.2,color,1);
        const edge = vertex(u+.3*side,v+.09,color,.9,.04);
        const tip = vertex(u+.43*side,v-(side>0 ? .52 : .31),color,1,.1);
        const back = vertex(u+.08*side,v-.25,color,.85,.04);
        const fold = vertex(u+.2*side,v-.08,'#fffae3',.9,.14);
        indices.push(base,edge,fold, edge,tip,fold);
        indices.push(base,fold,back, back,fold,tip);
      }
    });
  }

  // Dark backing keeps the survey cord readable over pale or unlit ground.
  for (const [width,color] of [[.23,ink],[.12,string]]) {
    const offset = .12-width/2;
    for (let i=0; i<w; i+=2) for (const j of [offset,d-width-offset]) strip(i,j,2,width,color,1);
    for (let j=0; j<d; j+=2) for (const i of [offset,w-width-offset]) strip(i,j,width,2,color,1);
  }
  function peg(u,v) {
    disc(u,v,.56,ink,0);
    disc(u,v,.49,'#fff4cd',.1);
    disc(u,v,.34,accent,.13);
    disc(u,v,.17,ink,.15);
  }
  if (first) peg(1,1);
  else for (const u of [.57,w-.57]) for (const v of [.57,d-.57]) peg(u,v);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  return geometry;
}

export function createFieldPreview(scene) {
  let mesh;
  function draw(s,rect,error,crops=[]) {
    const geometry = previewGeometry(s,rect,error,crops);
    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
      return;
    }
    const material = new THREE.MeshBasicMaterial({
      vertexColors:true, transparent:true, depthTest:false, depthWrite:false,
      side:THREE.DoubleSide, forceSinglePass:true, toneMapped:false, fog:false,
    });
    mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'field-preview';
    mesh.renderOrder = 120;
    scene.add(mesh);
  }
  function clear() {
    if (!mesh) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh = null;
  }
  return {draw,clear};
}
