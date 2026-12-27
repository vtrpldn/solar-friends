import * as THREE from 'three';

// Shared low-poly anatomy for wild and farm animals. A model is written in one set of
// coordinates, in metres, standing on y=0 with its nose towards +Z. Every joint remembers
// where it rests, so the parts of a jointed figure are placed exactly like the rest of it.
// Whatever hangs from one joint is baked into a single vertex-coloured mesh: one draw a joint.
export const sides=[-1,1];
export const ink=0x2b2322,cream=0xf3e4c4;
const material=new THREE.MeshStandardMaterial({roughness:.95,vertexColors:true,flatShading:true});
const color=new THREE.Color();

export function joint(parent,x=0,y=0,z=0){
  const g=new THREE.Group(),from=parent.rest||[0,0,0];
  g.rest=[x,y,z];
  g.position.set(x-from[0],y-from[1],z-from[2]);
  parent.add(g);
  return g;
}
function triangle(g,hex,a,b,c){
  const out=g.batch??={points:[],inks:[]},[x,y,z]=g.rest||[0,0,0];
  color.setHex(hex);
  for(const p of [a,b,c]){
    out.points.push(p[0]-x,p[1]-y,p[2]-z);
    out.inks.push(color.r,color.g,color.b);
  }
}
// A flat sheet seen from both sides: ears, fins, feathers and leaves.
export function sheet(g,hex,points,under=hex){
  for(let i=1;i<points.length-1;i++){
    triangle(g,hex,points[0],points[i],points[i+1]);
    triangle(g,under,points[0],points[i+1],points[i]);
  }
}
// The same for a paired part. Points are given so that the right-hand one faces up or outwards.
export const skin=(g,s,top,points,under=top)=>s>0?sheet(g,top,points,under):sheet(g,under,points,top);
// The main form: elliptical rings [y, z, half width, half height, x] joined along a spine, from
// tail to nose or from hip to toe. `paint` is a colour, or a function of a facet's place: how far
// it faces up (-1 to 1), which ring it follows, and where its middle is.
export function tube(g,rings,paint,n=8){
  const loops=rings.map(([y,z,w,h,x=0],i)=>{
    const a=rings[Math.max(0,i-1)],b=rings[Math.min(rings.length-1,i+1)];
    let ty=b[0]-a[0],tz=b[1]-a[1];
    const length=Math.hypot(ty,tz)||1;
    ty/=length;tz/=length;
    return Array.from({length:n},(_,k)=>{
      const angle=(k+.5)*2*Math.PI/n,up=Math.sin(angle)*h;
      return [x+Math.cos(angle)*w,y+tz*up,z-ty*up];
    });
  });
  // Each triangle is inked by itself, which gives patches and spots an uneven edge.
  const face=(ring,up,a,b,c)=>{
    const [px,py,pz]=[0,1,2].map(i=>(a[i]+b[i]+c[i])/3);
    triangle(g,typeof paint==='number'?paint:paint({ring,up,x:px,y:py,z:pz}),a,b,c);
  };
  for(let i=0;i<loops.length-1;i++)for(let k=0;k<n;k++){
    const next=(k+1)%n,a=loops[i][k],b=loops[i][next],c=loops[i+1][next],d=loops[i+1][k];
    const up=Math.sin((k+1)*2*Math.PI/n);
    face(i,up,a,b,d);face(i,up,b,c,d);
  }
  for(const end of [0,loops.length-1]){
    const [,,w,h]=rings[end],loop=loops[end];
    if(Math.max(w,h)<.004)continue;
    for(let k=1;k<n-1;k++)end?face(end-1,0,loop[0],loop[k],loop[k+1]):face(0,0,loop[0],loop[k+1],loop[k]);
  }
}
// A straight limb between any two points, open at the ends.
export function rod(g,hex,a,b,r,t=r,n=5){
  const from=new THREE.Vector3(...a),along=new THREE.Vector3(...b).sub(from).normalize();
  const u=new THREE.Vector3(Math.abs(along.x)>.9?0:1,0,Math.abs(along.x)>.9?1:0).cross(along).normalize();
  const v=new THREE.Vector3().crossVectors(along,u);
  const ring=(at,radius)=>Array.from({length:n},(_,k)=>{
    const angle=k*2*Math.PI/n;
    return [0,1,2].map(i=>at[i]+radius*(Math.cos(angle)*u.getComponent(i)+Math.sin(angle)*v.getComponent(i)));
  });
  const start=ring(a,r),end=ring(b,t);
  for(let k=0;k<n;k++){
    const next=(k+1)%n;
    triangle(g,hex,start[k],start[next],end[k]);
    if(t>.002)triangle(g,hex,start[next],end[next],end[k]);
  }
}
const pebble=new THREE.IcosahedronGeometry(1,0).attributes.position;
const bead=new THREE.OctahedronGeometry(1,0).attributes.position;
export function ball(g,hex,[x,y,z],[a,b=a,c=a],shape=pebble){
  const at=i=>[x+shape.getX(i)*a,y+shape.getY(i)*b,z+shape.getZ(i)*c];
  for(let i=0;i<shape.count;i+=3)triangle(g,hex,at(i),at(i+1),at(i+2));
}
export function eyes(g,x,y,z,r,{ring,iris=ink}={}){
  for(const s of sides){
    if(ring)ball(g,ring,[s*(x-r*.4),y,z-r*.25],[r*.8,r*1.75,r*1.75]);
    ball(g,iris,[s*x,y,z],[r]);
    if(iris!==ink)ball(g,ink,[s*(x+r*.55),y,z+r*.35],[r*.62],bead);
    ball(g,0xffffff,[s*(x+r*.7),y+r*.5,z+r*.6],[r*.28],bead);
  }
}
// A hoof or paw: a block with a flat sole and a narrower top.
export function foot(g,hex,x,z,w,h,back,front,top=.75){
  const p=[];
  for(const [y,k] of [[0,1],[h,top]])for(const [sx,sz] of [[-1,-back],[1,-back],[1,front],[-1,front]])
    p.push([x+sx*w*k,y,z+sz*k]);
  const quad=(a,b,c,d)=>{triangle(g,hex,p[a],p[b],p[c]);triangle(g,hex,p[a],p[c],p[d]);};
  quad(0,1,2,3);quad(7,6,5,4);quad(0,4,5,1);quad(1,5,6,2);quad(2,6,7,3);quad(3,7,4,0);
}
// Bakes the parts. `facing: 'x'` turns a finished figure to look along +X, as farm animals do.
export function finish(root,{facing='z'}={}){
  const groups=[];
  root.traverse(o=>groups.push(o));
  for(const g of groups){
    if(facing==='x'&&g!==root)g.position.set(g.position.z,g.position.y,-g.position.x);
    const {batch}=g;
    delete g.batch;delete g.rest;
    if(!batch)continue;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(batch.points,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(batch.inks,3));
    if(facing==='x')geometry.rotateY(Math.PI/2);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    g.add(mesh);
  }
  return root;
}
export const isSharedAnimalMaterial=m=>m===material;
