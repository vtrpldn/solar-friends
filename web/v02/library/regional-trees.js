// Folded fronds, branching scaffolds and buttresses share one vertex-colour
// mesh per tree. Each specimen can still be bent independently by shapeTree.
import * as THREE from 'three';

const paint=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true,roughness:1});
paint.userData.preserveColor=true;
const inks=new Map();
function ink(hex){
  if(!inks.has(hex))inks.set(hex,new THREE.Color(hex).toArray());
  return inks.get(hex);
}
const tau=Math.PI*2, golden=2.399963;
const radial=([x,y,z],a,d,h=0,w=0)=>[x+Math.cos(a)*d-Math.sin(a)*w,y+h,z+Math.sin(a)*d+Math.cos(a)*w];
const base=[0,0,0];
// Stem height, spread, stem radius, frond colour, sunlit fold, fruit.
const palms={
  acai:[5.1,1.48,.085,0x1f654a,0x79ac58,0x402446],
  caranda:[4.9,1.68,.17,0x366c5c,0x9dbb85,0x49373b],
  butia:[2.35,2.09,.32,0x49796b,0x9eb9a1,0xf49a2f],
  buriti:[6.4,2.19,.26,0x246348,0x7ea840,0xb24b24],
  acuri:[2.6,2.15,.29,0x446626,0xa0b74b,0xd99424],
  licuri:[3.6,1.8,.18,0x577441,0xb7be67,0xc0812f],
};
// Height, branch origin, crown spread and thickness, bark, shadow, leaf, sun.
const forms={
  samauma:[9.2,.69,2.36,.86,0x978867,0x244d3b,0x427449,0x84a645],
  castanheira:[8.45,.72,2.15,1.13,0x796053,0x174736,0x316949,0x57904e],
  seringueira:[5.8,.48,1.64,1.24,0x897464,0x34572e,0x659137,0x9db947],
  cambara:[4.95,.32,1.67,1.36,0x755341,0x385c38,0x659040,0xa5b74c],
  paratudo:[4.55,.49,1.81,.84,0x9e8e6c,0x425534,0x8a9e45,0xbccc75],
  espinilho:[3.45,.24,2.31,.41,0x554031,0x53613c,0x899553,0xafb86b],
  corticeira:[4.24,.31,1.98,.85,0x765847,0x335f46,0x56855a,0x95b748],
  aroeira:[3.23,.2,1.78,.64,0x624837,0x405b45,0x6c8972,0xa3af7a],
  guapuruvu:[7.72,.68,2.15,.62,0xaea78b,0x356538,0x7aa542,0xb2c94d],
  pau_terra:[4.06,.37,1.82,.92,0x574437,0x52612e,0x829435,0xb5ad44],
  juazeiro:[4.03,.27,2.02,1.06,0x6b4934,0x314822,0x628132,0x899e43],
};
export function regionalTree(id,variant){
  const pos=[],colors=[],turn=variant*.91;
  function tri(a,b,c,tint,tip=tint){
    pos.push(...a,...b,...c);
    colors.push(...ink(tint),...ink(tint),...ink(tip));
  }
  function wood(a,b,r,t,color,n=6){
    for(let j=0;j<n;j++){
      const angle=tau*j/n,next=tau*(j+1)/n;
      const p=radial(a,angle,r),q=radial(a,next,r),u=radial(b,angle,t),v=radial(b,next,t);
      tri(p,q,u,color);tri(q,v,u,color);
    }
  }
  // Two irregular rings with a high sunlit shoulder.
  function crown(p,r,h,shadow,leaf,light,n=7){
    const bottom=radial(p,0,0,-h),top=radial(p,turn,r*.12,h);
    const edge=(i,upper)=>radial(p,turn+tau*(i%n)/n+(upper?.28:0),r*(upper?.74:1)*(.94+.08*Math.sin((i%n)*7)),h*(upper?.55:-.18));
    for(let i=0;i<n;i++){
      const a=edge(i,false),b=edge(i+1,false),c=edge(i,true),d=edge(i+1,true);
      tri(bottom,a,b,shadow,leaf);tri(a,b,c,leaf);tri(b,c,d,leaf,light);tri(c,d,top,light);
    }
  }
  function palm(stem){
    const [height,radius,thick,green,sun,fruit]=palms[id];
    const fan=id==='caranda'||id==='buriti',cluster=id==='acai';
    const h=height*(1+variant*.04)*(1-stem*.16),a=stem*golden+turn;
    const mid=radial(base,a,stem?.33:.08,h*.48),top=radial(base,a,stem?.9:.18,h);
    wood(base,mid,thick*1.32,thick,0x89694b);
    wood(mid,top,thick,thick*.84,0x948161);
    for(let i=1;i<8;i++){
      const p=mid.slice();
      for(let k=0;k<3;k++)p[k]+=(top[k]-mid[k])*i/8;
      wood(p,radial(p,a,0,.04),thick*1.1,thick*.9,0x594636);
    }
    const count=cluster?8:fan?17:15;
    for(let i=0;i<count;i++){
      const phi=a+i*golden,f=i/count,len=radius*(1-.54*f*f);
      const at=(t,w=0,up=0)=>radial(top,phi,len*t,len*((fan?-.48:-.78)+f*1.95)*t+len*(fan?.24:.9)*Math.sin(t*Math.PI)*.49+up,w);
      if(fan){
        tri(at(0,-.06),at(0,.06),at(.42),green,sun);
        const fold=j=>at(.86-.012*j*j,j*len*.077,-.034*Math.abs(j));
        for(let j=-5;j<=5;j++){
          const w=j*len*.102,t=1.07-.014*j*j;
          const tip=at(t,w,-Math.abs(w)*.23),joint=at(.38),rib=at(.86-.012*j*j,j*len*.077,.08-.034*Math.abs(j));
          const left=fold(j-.5),right=fold(j+.5);
          tri(joint,left,rib,green,sun);tri(joint,rib,right,sun,green);
          tri(left,rib,tip,green,sun);tri(rib,right,tip,sun);
        }
      }else{
        for(let j=0;j<6;j++){
          const t=j/6,s=(j+1)/6;
          tri(at(t,-.027),at(t,.027),at(s,.021),sun);tri(at(t,-.027),at(s,-.021),at(s,.021),green);
          for(const side of [-1,1]){
            const w=(.16+.27*Math.sin(t*Math.PI))*side;
            const tip=at(s+.12,w,-.15);
            tri(at(t),at(s),tip,green,sun);
            tri(at(s),at(s+.14,w*.69,-.1),tip,sun,green);
          }
        }
      }
    }
    for(let j=0;j<3;j++){
      const p=radial(top,j*golden,.22,-.47);
      wood(top,p,.04,.028,green,3);crown(p,.14,.25,0x493329,fruit,fruit,5);
    }
  }
  if(palms[id]){
    palm(0);
    if(id==='acai'){palm(1);palm(2);}
  }else if(id==='araucaria'){
    wood(base,[0,7.3,0],.29,.085,0x665042,9);
    for(let i=0;i<19;i++){
      const a=i*golden+turn,l=i<6?2.14:i<14?1.74:.88;
      const root=[0,4.35+i*.155,0],elbow=radial(root,a,l*.74,.16),tip=radial(elbow,a,l*.26,.61);
      wood(root,elbow,.09,.055,0x564135);
      wood(elbow,tip,.055,.04,0x564135);
      crown(tip,.68,.34,0x163634,0x28594a,0x51805b);
    }
    crown([0,7.45,0],.81,.54,0x163634,0x28594a,0x51805b);
  }else{
    const [height,start,r,depth,bark,dark,leaf,sun]=forms[id];
    const h=height*(1+.035*variant),t=h*.041;
    const joint=radial(base,turn,.14,h*start*.5),fork=radial(base,turn+1,.16,h*start);
    wood(base,joint,t*1.26,t,bark,8);wood(joint,fork,t,t*.79,bark,8);
    if(id==='samauma'||id==='castanheira'||id==='cambara'){
      for(let i=0;i<7;i++){
        const a=i*golden+turn,foot=radial(base,a,t*(i%2?3:4)),crest=radial(base,a,t*.65,h*(i%2?.19:.31));
        for(const sign of [-1,1])tri(radial(base,a,0,0,sign*t),foot,crest,bark,0xb59870);
      }
    }
    for(let i=0;i<11;i++){
      const a=turn+i*golden,l=r*(i<7?.67:.3);
      const elbow=radial(fork,a+.44,l*.68,(h-h*start)*(.24+.019*i));
      const tip=radial([0,h-depth,0],a,l,(i<7?-.48:.08)+Math.sin(i*8+turn)*.26);
      wood(fork,elbow,t*.5,t*.31,bark,5);
      wood(elbow,tip,t*.31,t*.12,bark,5);
      crown(tip,r*(i%2?.4:.47),depth*(i%2?.78:1),dark,leaf,sun);
      const tuft=radial(tip,a+.91,r*.3,depth*.27);
      crown(tuft,r*.26,depth*.51,dark,leaf,sun,5);
      if((id==='corticeira'||id==='aroeira')&&i%3===variant){
        for(let j=0;j<4;j++){
          const p=radial(tip,a+.19*j,r*.4,depth*.57);
          crown(p,.065,id==='corticeira'?.18:.065,0x812d1e,0xad4228,0xe46730,4);
        }
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const root=new THREE.Group(),mesh=new THREE.Mesh(geometry,paint);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return root;
}
