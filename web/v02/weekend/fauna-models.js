import * as THREE from 'three';
import {createCapybara,poseCapybara} from '../library/capybara.js';

// +Z is the nose. Anatomy is built in local units then scaled to the field.
// Rigid parts sharing a joint are baked together for one draw per joint.
const ink=0x281f20,cream=0xffedc3,gold=0xf4a72f,red=0xd74025,teal=0x197c76;
const sides=[-1,1],pi=Math.PI;
const sphere=new THREE.IcosahedronGeometry(1,1),low=new THREE.IcosahedronGeometry(1,0);
const color=new THREE.Color(),axis=new THREE.Vector3(0,1,0);
const material=new THREE.MeshStandardMaterial({roughness:.94,vertexColors:true,flatShading:true});
const V=(...a)=>new THREE.Vector3(...a);
function joint(parent,x=0,y=0,z=0){
 const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;
}
function part(g,geo,c,pos,scale,q){
 const batch=g.batch??={positions:[],inks:[]},point=V();
 color.setHex(c);
 const attr=geo.attributes.position;
 for(let i=0;i<attr.count;i++){
  point.fromBufferAttribute(attr,i).multiply(scale);
  if(q)point.applyQuaternion(q);
  point.add(pos);batch.positions.push(point.x,point.y,point.z);batch.inks.push(color.r,color.g,color.b);
 }
}
function egg(g,c,x,y,z,a,b,d,tilt=0){
 part(g,Math.max(a,b,d)<.105?low:sphere,c,V(x,y,z),V(a,b,d),tilt?new THREE.Quaternion().setFromAxisAngle(V(1,0,0),tilt):null);
}
function rod(g,c,a,b,r,t=r){
 const start=V(...a),end=V(...b),direction=end.clone().sub(start);
 const geo=new THREE.CylinderGeometry(t,r,direction.length(),7).toNonIndexed();
 part(g,geo,c,start.lerp(end,.5),V(1,1,1),new THREE.Quaternion().setFromUnitVectors(axis,direction.normalize()));
 geo.dispose();
}
function eyes(g,x,y,z,r,ring){
 for(const s of sides){
  if(ring)egg(g,ring,s*x,y,z,r*1.25,r*1.7,r*1.7);
  egg(g,ink,s*(x+r*.38),y,z+r*.39,r,r,r);
  egg(g,0xffffff,s*(x+r*1.12),y+r*.4,z+r*.82,r*.29,r*.29,r*.29);
 }
}
function finish(root){
 const groups=[];root.traverse(o=>{if(o.batch)groups.push(o);});
 for(const g of groups){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(g.batch.positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(g.batch.inks,3));
  geo.computeVertexNormals();delete g.batch;
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
 }
}
const pelts={
 wolf:[0xb55729,1.02,.95],deer:[0xc08247,.94,.95],anteater:[0x837464,.54,1.14],
 coati:[0x965533,.44,.64],armadillo:[0x866249,.32,.54],cavy:[0xba8252,.32,.43],
 sloth:[0x91806c,.37,.62],tamarin:[0xe49326,.35,.44],howler:[0x513224,.52,.64],
 otter:[0x5e3527,.32,.87],lizard:[0x374737,.25,.69],caiman:[0x45543a,.26,1.27]
};
const plumage={
 macaw:[0xd83924,0x2559a1,.64],parakeet:[0x60a939,0x287657,.38],toucan:[0x252731,0x162028,.52],
 jabiru:[0xf3ead5,0xded7c3,1.25],rhea:[0x9b8c75,0x756958,1.33],seriema:[0xb7a98d,0x795c44,.8],
 owl:[0x79563f,0x654e3c,.42],hummer:[0x188069,0x445461,.21],nestbird:[0xbb5726,0x695044,.32],
 gull:[0xfff9eb,0xa6b5bf,.59],sandpiper:[0xf2ecd8,0x93816e,.3]
};
export function animalRig(id){
 if(id==='capybara'){
  const root=createCapybara();
  return {root,pose:(t,pace)=>poseCapybara(root,t,pace>.25)};
 }
 const root=new THREE.Group(),body=joint(root),legs=[],wings=[],tail=[],feelers=[];
 let head,scale=1,level=0,swim=false,flutter=0;
 function limb(s,z,y,width,c,foot,hind=false){
  const hip=joint(body,s*width,0,z),k=hind?.085:-.072;
  rod(hip,c,[0,0,0],[0,-y*.52,k],width*.39,width*.26);
  const shin=joint(hip,0,-y*.52,k);
  rod(shin,foot,[0,0,0],[0,-y*.48+.045,-k],width*.23,width*.16);
  if(plumage[id]){
   for(const dir of [-1,0,1])rod(shin,foot,[0,-y*.48+.039,-k],[dir*.043,-y*.48+.008,.135-k-.026*Math.abs(dir)],.022,.011);
  }else if(id==='deer'){
   for(const dir of sides)egg(shin,foot,dir*.022,-y*.48+.032,.022-k,.026,.037,.077);
  }else egg(shin,foot,0,-y*.48+.04,.045-k,width*.37,.043,.097);
  legs.push({hip,shin,s,hind});
 }
 function train(length,r,c,slope,rings=false){
  let parent=body;
  for(let i=0;i<7;i++){
   const part=joint(parent,0,0,i?-length/7:-.48);
   const radius=r*(1-i*.096);
   rod(part,rings&&i%2?ink:c,[0,0,0],[0,0,-length/7],radius,radius*.91);
   tail.push({part,pitch:i===0?slope:0});parent=part;
  }
 }
 if(pelts[id]){
  const [coat,y,size]=pelts[id];level=y;scale=size;
  const cat=id==='tamarin'||id==='howler',long=id==='anteater',shell=id==='armadillo';
  const reptile=id==='caiman'||id==='lizard',water=id==='otter'||id==='caiman';
  swim=water;
  const compact=id==='cavy'||id==='sloth',width=compact?.27:reptile?.31:.235;
  egg(body,coat,0,0,0,width,shell?.33:reptile?.17:.255,compact?.46:.625);
  egg(body,reptile?0xa6a170:cat?coat:0xd7ae78,0,-.09,.12,width*.88,.151,.415);
  const shoulder=id==='deer'?.49:id==='wolf'?.26:cat?.22:.07;
  rod(body,coat,[0,.02,.31],[0,shoulder,.61],.215,.134);
  head=joint(body,0,shoulder,.61);
  egg(head,coat,0,.01,.07,.18,.173,.219);
  if(id==='wolf'){
   for(let i=0;i<7;i++)egg(body,ink,0,.22+i*.023,i*.077,.07,.105,.11);
   egg(head,cream,0,-.048,.225,.112,.092,.192);
  }
  if(cat||id==='sloth'){
   const mane=id==='tamarin'?0xfaad30:coat;
   for(let i=0;i<12;i++)egg(head,mane,.185*Math.sin(i*pi/6),.195*Math.cos(i*pi/6),.09,.087,.103,.12);
   egg(head,cat?0x462825:cream,0,.01,.19,.158,.159,.099);
   eyes(head,.079,.039,.252,.04,cat?0xc28149:0x4b3029);
   egg(head,ink,0,-.029,.29,.042,.024,.026);
  }else{
   const nose=long?.59:id==='caiman'?.49:reptile?.28:id==='coati'?.37:compact?.14:.26;
   const snout=long?.064:id==='caiman'?.135:reptile?.091:.076;
   if(long)rod(head,0x796451,[0,.025,.065],[0,-.08,.73],.146,.034);
   if(id==='lizard'){
    for(const side of sides)for(let i=0;i<5;i++)egg(body,cream,side*.272,.027,-.25+i*.117,.019,.031,.034);
    rod(head,red,[0,-.07,.4],[0,-.11,.546],.012,.005);
   }
   egg(head,reptile?coat:0xc6a07b,0,-.05,.13+nose*.42,snout*1.25,snout*.76,nose*.71,.15);
   egg(head,ink,0,-.079,.13+nose*1.06,snout*.65,.048,.056);
   eyes(head,.152,.076,.135,.031,id==='coati'?cream:null);
   if(!reptile&&!long)for(const s of sides){
    const h=id==='wolf'?.29:id==='deer'?.2:.085;
    rod(head,coat,[s*.102,.093,.01],[s*.208,h+.131,-.04],.099,.018);
    egg(head,0xd89172,s*.151,.116+h*.56,.035,.044,h*.46,.029);
   }
  }
  for(const s of sides){
   for(const hind of [false,true])limb(s,hind?-.35:.33,y,width*.76,coat,id==='wolf'||id==='deer'?ink:coat,hind);
   if(id==='deer'){
    rod(head,0x815331,[s*.09,.13,0],[s*.178,.46,-.13],.031,.014);
    rod(head,0xa57e52,[s*.14,.31,-.07],[s*.18,.43,.05],.021,.009);
    egg(body,cream,s*.127,.032,-.49,.088,.14,.12);
   }
   if(long){
    rod(body,cream,[s*.194,-.12,.42],[s*.21,.17,-.17],.153,.01);
    rod(body,ink,[s*.202,-.14,.41],[s*.222,.14,-.12],.126,.012);
   }
   if(id==='otter')egg(head,cream,s*.084,-.115,.139,.071,.064,.099);
   if(id==='coati')egg(head,ink,s*.128,.042,.167,.052,.052,.115);
  }
  if(shell||reptile){
   for(let i=0;i<(shell?6:9);i++){
    const z=shell?(i-2.5)*.112:(i-4)*.109;
    if(id==='lizard')continue;
    if(shell)egg(body,i%2?0x5e473e:0xa58465,0,.074,z,.273-z*z*.34,.308-z*z*.52,.071);
    else for(const s of [-1,0,1])rod(body,i%2?0x64704a:0x938745,[s*.11,.112,z],[s*.11,.22,z-.04],.064,.014);
   }
  }
  if(long){
   for(let i=0;i<7;i++)egg(body,i%2?0x3e3732:0x544a40,.085*Math.sin(i),-.14+i*.031,-.93-i*.024,.157,.216,.65,.17-i*.069);
  }
  else if(!compact&&id!=='deer')train(cat?1.32:reptile?1.42:1.02,reptile?.164:id==='wolf'?.14:.085,coat,id==='coati'?1.08:cat?-.48:id==='wolf'?-.54:0,id==='coati'||id==='lizard');
  if(id==='sloth'){
   for(const {shin} of legs)for(const k of [-1,0,1]){
    rod(shin,cream,[k*.03,-.127,.084],[k*.03,-.21,.153],.021,.008);
   }
  }
  if(id==='wolf')egg(tail.at(-1).part,cream,0,0,-.127,.067,.063,.129);
 }else if(plumage[id]){
  const [coat,wing,size]=plumage[id];scale=size;
  const tall=['jabiru','seriema','rhea'].includes(id),owl=id==='owl',wader=id==='sandpiper';
  const dark=id==='jabiru'?ink:coat,feet=id==='seriema'?red:id==='jabiru'?ink:gold;
  const flying=['macaw','parakeet','gull','hummer'].includes(id);
  level=flying?0:tall?.72:wader?.38:.252;
  egg(body,coat,0,0,0,.24,.248,.403);
  const neck=tall?.54:owl?.29:.15;
  rod(body,dark,[0,.04,.18],[0,neck,.39],.154,tall?.078:.13);
  if(id==='jabiru')egg(body,red,0,.241,.258,.136,.117,.128);
  head=joint(body,0,neck,owl?.12:.397);
  egg(head,dark,0,0,.02,owl?.258:.166,owl?.225:.158,owl?.2:.18);
  if(owl){
   for(const s of sides)egg(head,cream,s*.095,.03,.157,.108,.115,.04);
   eyes(head,.094,.04,.188,.052,gold);
   for(let i=0;i<8;i++)egg(body,cream,Math.sin(i*2.4)*.11,.1-i*.033,.355,.038,.028,.034);
  }else eyes(head,.141,.038,.081,.031,id==='macaw'?cream:null);
  const beak={toucan:.55,jabiru:.52,hummer:.47,sandpiper:.26,seriema:.17,owl:.09}[id]||.174;
  if(id==='toucan'){
   egg(head,gold,0,.01,.35,.128,.135,.315);egg(head,ink,0,.01,.59,.093,.106,.099);
   egg(body,cream,0,.071,.269,.192,.181,.16);
  }else if(id==='macaw'||id==='parakeet'){
   egg(head,cream,0,.016,.188,.105,.111,.111);
   rod(head,ink,[0,.02,.24],[0,-.127,.24],.066,.007);
  }else rod(head,tall||wader||id==='hummer'?ink:gold,[0,-.026,.13],[0,-.045,.154+beak],beak>.24&&id!=='jabiru'?.028:.071,.008);
  if(id==='seriema')for(let i=0;i<5;i++)rod(head,0x54362a,[0,.097,.13],[(i-2)*.028,.235,.194-i*.018],.019,.008);
  if(id==='hummer')egg(head,0xc32661,0,-.094,.063,.121,.091,.106);
  for(const s of sides){
   const pivot=joint(body,s*.154,.08,0);
   wings.push({pivot,s,fold:!flying});
   if(flying){
    const span=id==='gull'?1.18:.81;
    egg(pivot,wing,s*.35,0,0,.413,.071,.225);
    for(let j=0;j<7;j++){
     const c=id==='macaw'&&j<3?gold:j>4?ink:wing;
     rod(pivot,c,[s*.27,0,.14-j*.056],[s*(span-j*.042),-.051,.17-j*.093],.065,.025);
    }
   }else{
    egg(pivot,wing,s*.046,-.036,-.065,.12,.186,.326);
    for(let j=0;j<5;j++)egg(pivot,j%2?wing:coat,s*.109,-.07+j*.038,-.14,.058,.037,.203);
    limb(s,0,level,.128,feet,feet);
   }
   if(id==='rhea')for(let j=0;j<4;j++)egg(body,j%2?0x8c7c67:0xbbab90,s*.166,-.022,-.28+j*.1,.149,.21,.265,.34);
   rod(body,id==='macaw'?0xb52726:wing,[s*.048,0,-.22],[s*.115,.04,id==='macaw'?-.99:-.57],.079,.021);
  }
  flutter=id==='hummer'?37:id==='gull'?3.7:8;
  if(id==='nestbird'){
   for(let i=0;i<22;i++){
    const a=i*2.4;egg(root,i%2?0x8a5733:0xb98a49,.35*Math.sin(a),-.04+i*.003,.35*Math.cos(a),.105,.088,.104);
   }
   for(const s of sides)egg(root,0xbadddb,s*.13,.048,.26,.073,.083,.069);
  }
 }else if(id==='fish'||id==='boto'){
  const pink=id==='boto',coat=pink?0xbf8076:0x538d95;
  swim=true;scale=pink?1.38:.49;
  egg(body,coat,0,0,0,.206,.218,.632);
  egg(body,pink?0xf4c3b0:0xd0e7ca,0,-.082,.034,.173,.148,.532);
  head=joint(body,0,0,.421);
  egg(head,coat,0,0,0,.155,.161,.194);
  eyes(head,.143,.024,.063,.025);
  if(pink){
   egg(head,coat,0,.082,.09,.134,.132,.155);
   rod(head,0xd59483,[0,-.032,.119],[0,-.039,.461],.076,.034);
  }
  rod(body,coat,[0,.129,-.12],[0,pink?.283:.37,-.226],.098,.013);
  train(.421,.126,coat,0);
  for(const s of sides){
   egg(body,coat,s*.201,-.08,.127,.139,.032,.112);
   egg(tail.at(-1).part,pink?coat:gold,pink?s*.114:0,pink?0:s*.132,-.119,pink?.143:.027,pink?.032:.138,.122);
  }
 }else if(id==='frog'||id==='crab'){
  const crab=id==='crab',c=crab?0xefab72:0x7db443;scale=crab?.35:.28;level=.19;
  egg(body,c,0,0,0,.31,.174,.264);head=joint(body,0,.055,.14);
  egg(head,c,0,0,.027,.264,.158,.157);
  for(const side of sides)rod(head,crab?0xd19155:c,[side*.115,.03,.061],[side*.166,.147,.089],.047,.037);
  eyes(head,.166,.147,.089,.067,crab?cream:0xbed452);
  for(const s of sides){
   for(let i=0;i<(crab?4:2);i++){
    const leg=joint(body,s*.184,0,-.21+i*(crab?.111:.32));
    const end=[s*.194,.082,-.09];
    rod(leg,c,[0,0,0],end,.066,.036);rod(leg,c,end,[s*.267,-.178,.019],.041,.021);
    legs.push({hip:leg,s,hind:i%2===0});
   }
   if(crab){
    egg(body,c,s*.347,.078,.262,.102,.108,.136);
    for(const dir of sides)rod(body,red,[s*.34,.078,.313],[s*.35,.099+dir*.057,.479],.041,.006);
   }
  }
 }else{
  const bee=id==='bee',dragon=id==='dragonfly',ant=id==='ant',glow=id==='firefly';
  scale=ant?.137:bee?.25:dragon?.37:glow?.17:.39;
  level=ant?.113:0;
  egg(body,dragon?teal:ink,0,0,-.06,.114,.118,dragon?.536:.268);
  head=joint(body,0,0,.18);egg(head,ink,0,0,0,.121,.104,.102);
  if(bee)for(let i=0;i<3;i++)egg(body,gold,0,0,-.051-.091*i,.117-i*.013,.118-i*.013,.045);
  if(glow)egg(body,0xf7ff6c,0,0,-.27,.152,.135,.152);
  for(const s of sides){
   rod(head,ink,[s*.045,.042,.03],[s*.14,.21,.094],.015,.009);
   if(bee)egg(body,0xed9e30,s*.116,-.067,-.126,.04,.056,.054);
   if(ant){
    for(let i=0;i<3;i++){
     const pivot=joint(body,s*.061,0,i*.123-.165);
     rod(pivot,ink,[0,0,0],[s*.142,.07,0],.023,.015);
     rod(pivot,ink,[s*.142,.07,0],[s*.244,-.112,.061],.017,.008);
     legs.push({hip:pivot,s,hind:i===1});
    }
   }else{
    const pivot=joint(body,s*.069,0,0);wings.push({pivot,s});
    const hue=dragon?0xaee7d8:bee||glow?cream:0x2b94cd;
    for(const d of sides){
     egg(pivot,dragon?hue:ink,s*.264,0,d*.144,dragon?.445:.281,.02,dragon?.067:.174);
     if(!dragon)egg(pivot,hue,s*.25,.01,d*.144,.225,.024,.141);
     if(id==='butterfly')egg(pivot,cream,s*.415,.032,d*.154,.042,.011,.043);
    }
   }
  }
  if(ant){
   egg(head,0x78ab31,0,.245,.16,.082,.32,.181,.65);
   rod(head,0xc2d353,[.082,0,.024],[.082,.477,.334],.014,.006);
  }
  flutter=bee||dragon?42:19;
 }
 root.scale.setScalar(scale);body.position.y=level;
 finish(root);
 const slow=id==='sloth',rate=slow?.8:id==='wolf'||id==='deer'?5.2:id==='ant'?18:7;
 function pose(t,pace=1){
  const stride=t*rate,wave=Math.sin(stride),breath=Math.sin(t*2.23);
  body.position.y=level+.009*breath+(legs.length?.026*Math.abs(wave)*pace:0);
  body.rotation.z=.024*wave*pace;
  if(head){
   head.rotation.y=(id==='owl'?.87:.16)*Math.sin(t*(slow?.43:1.24))*(1-.64*pace);
   head.rotation.x=(.08+.07*breath)*(1-pace)+(id==='deer'||id==='seriema'||id==='rhea'||id==='sandpiper'?.55:0)*(1-pace)+.036*wave*pace;
  }
  for(const {hip,shin,s,hind} of legs){
   const phase=stride+(s>0?pi:0)+(hind?pi:0);
   hip.rotation.x=Math.sin(phase)*pace*(swim?.21:.49);
   if(shin)shin.rotation.x=Math.max(0,Math.cos(phase))*.49*pace*(hind?1:-1);
  }
  for(let i=0;i<tail.length;i++){
   const {part,pitch}=tail[i];
   part.rotation.y=Math.sin(t*(swim?5:1.62)-i*.52)*(swim?.215:.113);
   part.rotation.x=pitch+(id==='boto'?.17*Math.sin(t*3-i*.46):id==='coati'?.055:
     id==='howler'?.49:id==='tamarin'?.22:id==='wolf'?.088:0);
  }
  for(const {pivot,s,fold} of wings){
   const glide=id==='gull'||id==='macaw'?.55+.45*Math.sin(t*1.8):1;
   pivot.rotation.z=s*(fold?.04*breath:.17+Math.sin(t*flutter)*glide*(flutter>15?1:.71));
  }
 }
 pose(0,0);
 return {root,pose};
}
export function releaseRig(rig){
 rig.root.removeFromParent();
 const materials=new Set(),geometries=new Set();
 rig.root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);if(o.material!==material)materials.add(o.material);}});
 for(const geo of geometries)geo.dispose();
 for(const m of materials)m.dispose();
}
