import * as THREE from 'three';

let prototype;
export function addMonobloc(group){
  if(!prototype){
    const plastic=new THREE.MeshStandardMaterial({color:0xf4f4eb,roughness:.43,flatShading:true});
    prototype=new THREE.Mesh(mould(),plastic);
    prototype.castShadow=prototype.receiveShadow=true;
  }
  group.add(prototype.clone());
}

// One shared, flat-shaded mesh. Local +Z faces out of the chair.
function mould(){
  const vertices=[];
  function shell(outline,depth,place){
    const part=new THREE.ExtrudeGeometry(outline,{depth,curveSegments:2,bevelEnabled:false});
    const p=part.attributes.position;
    for(let i=0;i<p.count;i++)vertices.push(...place(p.getX(i),p.getY(i),p.getZ(i)));
    part.dispose();
  }
  function profile(points){
    return new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  }

  // Build narrow strips so no triangle cuts across the curve of the shell.
  const point=(x,y,d)=>[x,y,-.265-.19*(y-.46)+.96*x*x+d];
  function panel(a,b,c,d){
    vertices.push(...a,...b,...c,...a,...c,...d);
  }
  function strip(x,y,low,high,edges){
    const corners=[[x,low(x)],[y,low(y)],[y,high(y)],[x,high(x)]];
    const front=corners.map(([u,v])=>point(u,v,.028));
    const rear=corners.map(([u,v])=>point(u,v,0));
    panel(...front);
    panel(...rear.slice().reverse());
    for(const i of edges){
      const j=(i+1)%4;
      panel(front[j],front[i],rear[i],rear[j]);
    }
  }
  const bottom=()=>.46;
  const crest=x=>1.039-.92*x*x;
  const cap=x=>.954-.71*x*x;
  for(let i=-4;i<=3;i++){
    const a=i===-4?-.264:i*.061+.017,b=i===3?.264:(i+1)*.061-.017;
    strip(a,b,bottom,crest,[0,1,2,3]);
    if(i===3)break;
    const mid=(i+1)*.061;
    for(const [x,y] of [[b,mid],[mid,mid+.017]]){
      const base=u=>.566+Math.abs(mid-u);
      const arch=u=>cap(u)-Math.abs(mid-u);
      strip(x,y,bottom,base,[0,2]);
      strip(x,y,arch,crest,[0,2]);
    }
  }

  const seat=profile([[-.26,.19],[-.21,.25],[.21,.25],[.26,.19],[.277,-.155],
    [.267,-.196],[.225,-.222],[0,-.23],[-.225,-.222],[-.267,-.196],[-.277,-.155]]);
  shell(seat,.055,(x,z,d)=>[x,.442+d,-z]);

  // Side panels sweep from the rear leg into the arm and down into the front leg.
  const side=profile([[-.31,0],[-.258,.45],[-.248,.74],[-.167,.704],[.148,.676],
    [.19,.661],[.203,.623],[.246,0],[.196,0],[.114,.414],[-.13,.414],[-.26,0]]);
  side.holes.push(new THREE.Path([[-.177,.49],[.142,.49],[.14,.585],[.12,.626],
    [-.145,.65],[-.17,.624]].map(([z,y])=>new THREE.Vector2(z,y))));
  for(const sign of [-1,1]){
    shell(side,.047,(z,y,d)=>[sign*(.2405+Math.abs(y-.44)*.105)+.0235-d,y,z]);
    shell(profile([[-.25,.743],[-.14,.707],[.151,.681],[.19,.662],
      [.2,.632],[.148,.645],[-.158,.67],[-.25,.696]]),.072,
      (z,y,d)=>[sign*.257+.036-d,y,z]);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}
