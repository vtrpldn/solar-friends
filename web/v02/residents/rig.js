import {chairPose,neighbourhoodProps,poseNeighbourhood} from './neighbourhood-motion.js';
import {siteKits,poseSite} from './site-motion.js';
import * as THREE from "three";
import { poseLeisure } from "./leisure-motion.js";
import { plantFeet, poseStride, soleHeight } from "./stride.js";
import { poseSocial } from "./social-motion.js";
import { poseWork } from "./work-motion.js";
import { showLoad } from "./haul-motion.js";
import { box, cylinder, ball, beam, mesh } from "../workshop/models.js";
import {CAST,KIN} from "./roster.js";
export const RESIDENT_IDS = ["resident", ...CAST, ...KIN];
// Identity changes only the visible meshes: joint lengths and interaction anchors stay shared.
const looks = {
  joana: { hair:"braid", outfit:"vest", width:1.04, scarf:true },
  davi: { hair:"short", outfit:"overalls", width:1.14, hat:true, beard:true },
  marina: { hair:"short", outfit:"shirt", width:.94, glasses:true, shorts:true },
  rafael: { hair:"curls", outfit:"overalls", width:1.12, scarf:true },
  teresa: { hair:"puffs", outfit:"apron", width:1.15 },
  miguel: { hair:"short", outfit:"vest", width:.96, beard:true, shorts:true },
  camila: { hair:"curls", outfit:"shirt", width:.89, glasses:true },
  antonio: { hair:"short", outfit:"apron", width:1.09, glasses:true, beard:true, grey:"#8d8680" },
  yara: { hair:"braid", outfit:"apron", width:.95, glasses:true },
  gabriel: { hair:"curls", outfit:"vest", width:.91, shorts:true },
  helena: { hair:"puffs", outfit:"vest", width:1.03, glasses:true },
  pedro: { hair:"short", outfit:"overalls", width:1.17, glasses:true },
  rosa: { hair:"puffs", outfit:"shirt", width:1.1, scarf:true },
  mateus: { hair:"curls", outfit:"shirt", width:1.06, beard:true, shorts:true },
  beatriz: { hair:"braid", outfit:"shirt", width:.92, shorts:true, scarf:true },
  // Relatives. A child is shown at their own height in metres.
  clara: { hair:"braid", outfit:"overalls", width:.9, height:1.22 },
  tomas: { hair:"curls", outfit:"shirt", width:1, shorts:true, height:1.03 },
  lia: { hair:"short", outfit:"shirt", width:1, shorts:true, height:.72 },
  ravi: { hair:"short", outfit:"vest", width:.88, shorts:true, glasses:true, height:1.34 },
  nair: { hair:"braid", outfit:"apron", width:1.02, grey:"#cfc8c0" },
  alcides: { hair:"short", outfit:"vest", width:1, beard:true, grey:"#b9b4ae" },
  aurora: { hair:"braid", outfit:"shirt", width:.95, height:.72 },
  joao: { hair:"short", outfit:"overalls", width:1, height:.72 },
  maya: { hair:"puffs", outfit:"overalls", width:.95, height:.72 },
  theo: { hair:"curls", outfit:"shirt", width:1, shorts:true, height:.72 },
  jaci: { hair:"braid", outfit:"shirt", width:.95, scarf:true, height:.72 },
  caio: { hair:"short", outfit:"shirt", width:1, shorts:true, height:.72 },
  resident: { hat: true, hair: "short", outfit: "shirt", width: 1 },
  iara: { hat: true, hair: "braid", outfit: "overalls", width: 0.9 },
  bento: { hair: "curls", outfit: "vest", width: 1.18, beard: true },
  luz: { hair: "bun", outfit: "apron", width: 1.07 },
  caua: { hair: "short", outfit: "shirt", width: 0.9, shorts: true, scarf: true },
  nina: { hair: "puffs", outfit: "overalls", width: 0.88, glasses: true },
};
const palettes = new Map();
function detailMaterial(color) {
  const key = `detail-${color}`;
  if (!palettes.has(key)) palettes.set(key, new THREE.MeshStandardMaterial({color, roughness: 1, side: THREE.DoubleSide}));
  return palettes.get(key);
}
function joint(parent, name, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// A flat panel across the cheekbones keeps the painted features legible.
// Each row describes a horizontal cut, from chin to crown, in metres.
const portraits = {
  joana: { cheek:0.182, jaw:0.124, chin:-0.172, brow:-0.01, nose:0.052, smile:0.006, tilt:-0.07 },
  davi: { cheek:0.189, jaw:0.137, chin:-0.175, brow:-0.005, nose:0.063, smile:0.013, tilt:-0.06 },
  marina: { cheek:0.196, jaw:0.133, chin:-0.178, brow:0, nose:0.057, smile:0.02, tilt:-0.05 },
  rafael: { cheek:0.186, jaw:0.129, chin:-0.181, brow:0.005, nose:0.068, smile:0.01, tilt:-0.04 },
  teresa: { cheek:0.193, jaw:0.125, chin:-0.184, brow:-0.007, nose:0.062, smile:0.017, tilt:-0.03 },
  miguel: { cheek:0.183, jaw:0.138, chin:-0.187, brow:-0.002, nose:0.056, smile:0.007, tilt:-0.02 },
  camila: { cheek:0.19, jaw:0.134, chin:-0.173, brow:0.003, nose:0.067, smile:0.014, tilt:-0.01 },
  antonio: { cheek:0.197, jaw:0.13, chin:-0.176, brow:-0.009, nose:0.061, smile:0.021, tilt:0 },
  yara: { cheek:0.187, jaw:0.126, chin:-0.179, brow:-0.004, nose:0.055, smile:0.011, tilt:0.01 },
  gabriel: { cheek:0.194, jaw:0.139, chin:-0.182, brow:0.001, nose:0.066, smile:0.018, tilt:0.02 },
  helena: { cheek:0.184, jaw:0.135, chin:-0.185, brow:0.006, nose:0.06, smile:0.008, tilt:0.03 },
  pedro: { cheek:0.191, jaw:0.131, chin:-0.188, brow:-0.006, nose:0.054, smile:0.015, tilt:0.04 },
  rosa: { cheek:0.198, jaw:0.127, chin:-0.174, brow:-0.001, nose:0.065, smile:0.022, tilt:0.05 },
  mateus: { cheek:0.188, jaw:0.14, chin:-0.177, brow:0.004, nose:0.059, smile:0.012, tilt:0.06 },
  beatriz: { cheek:0.195, jaw:0.136, chin:-0.18, brow:-0.008, nose:0.053, smile:0.019, tilt:0.07 },
  clara: { cheek:.2, jaw:.118, chin:-.158, brow:-.006, nose:.04, smile:.026, tilt:-.05 },
  tomas: { cheek:.21, jaw:.135, chin:-.15, brow:-.01, nose:.036, smile:.03, tilt:.06 },
  lia: { cheek:.215, jaw:.15, chin:-.145, brow:0, nose:.03, smile:.03, tilt:.02 },
  ravi: { cheek:.192, jaw:.115, chin:-.165, brow:.002, nose:.045, smile:.016, tilt:-.08 },
  nair: { cheek:.186, jaw:.135, chin:-.18, brow:-.01, nose:.06, smile:.026, tilt:.05 },
  aurora: { cheek:.208, jaw:.135, chin:-.15, brow:-.004, nose:.034, smile:.028, tilt:-.06 },
  joao: { cheek:.204, jaw:.142, chin:-.152, brow:-.012, nose:.038, smile:.022, tilt:.04 },
  maya: { cheek:.212, jaw:.128, chin:-.148, brow:.002, nose:.032, smile:.034, tilt:.07 },
  theo: { cheek:.206, jaw:.148, chin:-.15, brow:-.008, nose:.042, smile:.018, tilt:-.04 },
  jaci: { cheek:.214, jaw:.124, chin:-.154, brow:.004, nose:.034, smile:.024, tilt:.03 },
  caio: { cheek:.202, jaw:.144, chin:-.156, brow:-.002, nose:.04, smile:.03, tilt:-.07 },
  alcides: { cheek:.186, jaw:.14, chin:-.186, brow:.006, nose:.074, smile:.01, tilt:-.03 },
  resident: { cheek:.19, jaw:.15, chin:-.17, brow:.005, nose:.065, smile:.012, tilt:.03 },
  iara: { cheek:.173, jaw:.099, chin:-.19, brow:-.005, nose:.054, smile:.024, tilt:-.095 },
  bento: { cheek:.218, jaw:.196, chin:-.17, brow:.004, nose:.084, smile:.013, tilt:.055 },
  luz: { cheek:.205, jaw:.143, chin:-.157, brow:-.014, nose:.047, smile:.032, tilt:.12 },
  caua: { cheek:.152, jaw:.118, chin:-.213, brow:-.008, nose:.092, smile:-.006, tilt:-.055 },
  nina: { cheek:.188, jaw:.114, chin:-.15, brow:.002, nose:.044, smile:.017, tilt:-.13 },
};
// Thin fabric strips need no hidden box faces. Each row is height, half-width and depth.
function cloth(parent, material, rows) {
  const points=[], faces=[];
  for(const [y,w,z] of rows){
    const i=points.length/3;
    points.push(-w,y,z,w,y,z);
    if(i)faces.push(i-2,i-1,i,i,i-1,i+1);
  }
  return surface(parent,material,points,faces);
}

// Normalized cross-sections. Rows supply height, half-width, front and back
// depths, and an optional sideways shift. Omit caps only inside other meshes.
const broad = [[.65,1],[-.65,1],[-1,0],[-.68,-1],[.68,-1],[1,0]];
const cheeks = [[.6,1],[-.6,1],[-.94,.49],[-1,-.33],[-.58,-1],[.58,-1],[1,-.33],[.94,.49]];
const limb = [[.59,1],[-.59,1],[-1,-.22],[0,-1],[1,-.22]];
function carve(parent, material, rows, capped=true, profile=broad) {
  const n=profile.length;
  const points = [], faces = [];
  for (const [y,w,front,back,shift=0] of rows) {
    const start = points.length / 3;
    for (const [x,z] of profile)
      points.push(x*w+shift,y,z*(z>0 ? front : back));
    if (start) for (let i=0;i<n;i++) {
      const a=start+i,b=start+(i+1)%n;
      faces.push(a-n,a,b,b,b-n,a-n);
    }
  }
  const end=points.length/3-n;
  for(let i=1;i<n-1;i++) {
    if(capped===true || capped==="bottom")faces.push(0,i,i+1);
    if(capped===true || capped==="top")faces.push(end,end+i+1,end+i);
  }
  return surface(parent,material,points,faces);
}

function surface(parent,material,points,faces) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  // Use the workshop palette so clothing and skin still take their identity colours.
  return mesh(parent,shape,material,0,0,0);
}

function portrait(head,id) {
  const {cheek,jaw,chin,brow,nose,smile}=portraits[id] || portraits.resident;
  const face=carve(head,'skin',[[chin,jaw*.71,.11,.072],[-.112,jaw,.153,.122],[ -.076,cheek,.167,.15],
    [.09,cheek,.167,.16],[.174,cheek*.78,.105,.119]],true,cheeks);
  face.name="face";
  const ink=[], eyes=[];
  function stroke(x,y,u,v,weight) {
    ink.push(x,y,.17, u,v,.17, x,y+weight,.17,
             u,v,.17, u,v+weight*.7,.17, x,y+weight,.17);
  }
  for(const side of [-1,1]){
    const x=side*cheek*.38;
    const ear=mesh(head,new THREE.OctahedronGeometry(.045),"skin",side*cheek,-.035,0);
    ear.scale.set(.74,1,.76);
    const arch=id==="iara" && side===1 ? .063 : .046;
    stroke(x-.035,arch-side*brow,x+.035,arch+side*brow, id==='bento' ? .023:.013);
    const start=ink.length;
    if(id==='luz'){
      stroke(x-.027,.002,x,.015,.011);
      stroke(x,.015,x+.027,.004,.011);
    }else{
      stroke(x-.011,-.012,x+.011,-.012,id==='bento' ? .022:.035);
    }
    eyes.push([start,ink.length]);
  }
  const lips=ink.length;
  stroke(-.045,-.077+smile*.55,.005,-.077,.011);
  stroke(.005,-.077,.05,-.077+smile,.011);
  const marks=new THREE.BufferGeometry();
  marks.setAttribute('position',new THREE.Float32BufferAttribute(ink,3));
  marks.computeVertexNormals();
  head.add(new THREE.Mesh(marks,detailMaterial('#281d22')));
  // A wedge with a high bridge gives each silhouette a clear profile.
  const bridge=carve(head,'skin',[[-.049,.032,.006,.01],[-.03,.034,nose,.01],[.047,.011,.002,.01]],false,limb);
  bridge.position.z=.165;

  // Animate the painted strokes themselves. No extra draw calls, and no
  // geometry uploads while the eyes and mouth are still.
  const position=marks.getAttribute('position');
  const phase=RESIDENT_IDS.indexOf(id)*1.41;
  let previousBlink=0,previousMouth=0;
  return (action,time,clock)=>{
    const t=THREE.MathUtils.euclideanModulo(clock+phase,13.8);
    const pulse=centre=>1-smoothstep(Math.abs(t-centre),.018,.117);
    let blink=pulse(2.91)+pulse(7.8)+pulse(8.12)+pulse(11.96);
    let mouth=0;
    if(action==='chat') {
      const beat=THREE.MathUtils.euclideanModulo(time,3.5);
      mouth=(.5+.5*Math.sin(time*16))*(smoothstep(beat,.2,.48)-smoothstep(beat,2.47,2.86));
    } else if(action==='yawn') {
      const breath=THREE.MathUtils.euclideanModulo(time,4.1);
      mouth=smoothstep(breath,.34,1.15)-smoothstep(breath,1.81,2.55);
      blink=Math.max(blink,mouth*.88);
    } else if(action==='grin'||action==='tease'||action==='highFive') {
      mouth=.55+.11*Math.sin(time*5);blink=Math.max(blink,.3);
    } else if(action==='laugh') {
      const laugh=THREE.MathUtils.euclideanModulo(time,2.45);
      const amount=smoothstep(laugh,0,.36)-smoothstep(laugh,1.36,2.03);
      mouth=amount*(.7+.3*Math.cos(laugh*16));
      blink=Math.max(blink,amount*.7);
    }
    if(blink===previousBlink && mouth===previousMouth)return;
    for(const [start,end] of eyes) {
      for(let j=start+1;j<end;j+=3)position.array[j]=ink[j]*(1-.82*blink);
    }
    for(let j=lips;j<ink.length;j+=3) {
      const middle=1-Math.abs(ink[j]-.005)/.05;
      position.array[j+1]=ink[j+1]-.026*mouth*middle;
    }
    previousBlink=blink;
    previousMouth=mouth;
    position.needsUpdate=true;
  };
}

export function createResident(id = "resident") {
  const look = looks[id] || looks.resident;
  const root = new THREE.Group(),
    hips = joint(root, "hips", 0, 0.9),
    head = joint(hips, "head", 0, 0.59);
  const apron = look.outfit === "apron", bib = look.outfit === "overalls";
  const width = look.width;
  const torso = carve(hips,"shirt",[
    [look.shorts ? -.066 : -.024, apron ? .251 : .226,.152,.138],
    [.108, apron ? .202 : .208,.141,.126],
    [.272,.246,.159,.141],
    [.347,.218,.132,.122],
    [.411,.096,.086,.088],
  ]);
  torso.scale.x = width;
  ball(hips,.22,"trousers",0,-.015,0,[1,.55,.7],0);
  const clothes = joint(hips, "clothing");
  const hemPivot = joint(clothes,"hem",0,.07,.155);
  if (bib || apron) {
    const material = apron ? "plaster" : "trousers";
    // Follow the waist, then fold the straps over the slope of the shoulder.
    cloth(clothes,material,[[.012,.163,.157],[.108,.132,.148],[.293,.123,.161]]).scale.x=width;
    for (const side of [-1,1]) {
      const strap=cloth(clothes,material,[[.277,.021,.165],[.343,.022,.141],[.391,.022,.089],[.394,.022,-.079],[.343,.022,-.133],[.27,.023,-.15],[.014,.024,-.145]]);
      strap.position.x=side*.101*width;
    }
    cloth(clothes,look.glasses ? "teal" : "earth",[[.103,.029,.154],[.13,.061,.157],[.193,.061,.161]]);
    if(apron){
      cloth(hemPivot,material,[[-.26,.208,.051],[-.08,.179,.018],[0,.159,0]]);
      for(const y of [-.21,-.172])
        cloth(hemPivot,"tile",[[y,.193,.009-y*.18],[y+.016,.19,.006-y*.18]]);
    }
  } else if (look.outfit === "vest") {
    carve(clothes,"earth",[[.012,.27,.125,.158],[.291,.305,.115,.16],[.393,.164,.08,.117]],false);
    for(const side of [-1,1]){
      const panel=cloth(clothes,"earth",[[.016,.078,.167],[.116,.093,.16],[.28,.096,.17],[.363,.057,.129],[.393,.039,.069]]);
      panel.position.x=side*.123;
      cloth(clothes,"timber",[[.073,.048,.174],[.149,.059,.17]]).position.x=side*.123;
    }
  }
  if(look.scarf){
    cylinder(clothes,.128,.205,.085,"teal",0,.385,0,7);
    const scarf=box(clothes,.092,.205,.035,"teal",.092,.298,.15);
    scarf.rotation.z=-.5;
  }
  carve(hips,"skin",[[.386,.083,.08,.08],[.539,.076,.074,.074]],false,limb);
  const expression=portrait(head,id);
  const shortHair = look.hair === "short" && !look.hat;
  const {cheek}=portraits[id] || portraits.resident;
  if(shortHair || look.hat || look.glasses || look.hair==="braid"){
    const hair=carve(head,'hair',[[.078,cheek+.013,.18,.18],
    [.174,cheek+.018,.18,.188],[shortHair ? .293 : .235,cheek*.6,.09,.09,shortHair?-.067:0]]);
    hair.rotation.z=shortHair ? .19 : -.045;
    if(look.hat)hair.scale.y=.82;
    if(look.glasses)hair.scale.y=look.hair==="braid" ? 1 : .89;
  }
  ball(head,.19,'hair',0,.023,-.09,[1.03,.95,.76],0);
  const hairstyle = joint(head, "hairstyle");
  if (look.hat) {
    const brim = id === "iara" ? 0.405 : 0.3;
    hairstyle.rotation.z=id==="iara"?-.105:.045;
    hairstyle.rotation.x=-.105;
    cylinder(hairstyle, brim, brim, 0.045, "earth", 0, 0.20, 0, 8);
    cylinder(hairstyle, 0.14, 0.19, 0.11, "earth", 0, 0.285, 0, 6);
    mesh(hairstyle,new THREE.CylinderGeometry(.19,.195,.045,6,1,true),
      id === "iara" ? "teal" : "timber",0,.23,0);
  }
  if (look.hair === "braid") {
    for (let i = 0; i < 3; i++)
      ball(
        hairstyle,
        0.095 - i * 0.014,
        "hair",
        0.215,
        -0.08 - i * 0.11,
        0.08,
        [1, 1, 1],
        0,
      );
  }
  if (look.hair === "bun") {
    // A low bun joins the back of a fitted hair cap; the scarf follows
    // the forehead rather than forming a flat hat across the scalp.
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.247,8,3,0,Math.PI*2,0,Math.PI*.5),detailMaterial("#3a2a23"));
    cap.scale.set(.93,1,.91);cap.position.set(0,.06,-.018);hairstyle.add(cap);
    ball(hairstyle, 0.105, "hair", 0, 0.015, -0.235, [1, .95, .85], 0);
    const scarf=new THREE.Mesh(new THREE.TorusGeometry(.207,.045,3,8,Math.PI*1.3),detailMaterial("#b87351"));
    scarf.rotation.x=Math.PI/2;scarf.rotation.z=-Math.PI*.15;
    scarf.position.set(0,.105,-.01);hairstyle.add(scarf);
  }
  if (look.hair === "curls" || look.hair === "puffs") {
    for (const x of [-1, 1])
      ball(
        hairstyle,
        look.hair === "puffs" ? 0.155 : 0.137,
        "hair",
        x * (look.hair === "puffs" ? 0.24 : 0.14),
        look.hair === "puffs" ? 0.174 + x*.028 : 0.127,
        -0.065,
        [1, 1, 1],
        0,
      );
    ball(hairstyle, 0.14, "hair", 0, 0.19, -.01, [1.1, .85, 1.36], 0);
  }
  if(id==="bento"){
    ball(hairstyle,.137,"hair",0,.16,-.095,[1.2,1,.86],0);
    for(const side of [-1,1])
      ball(hairstyle,.105,"hair",side*.125,.166,.104,[1,1,.92],0);
  }
  if(look.glasses){
    const frames=joint(head,"glasses");
    for(const side of [-1,1]){
      const rim=new THREE.Mesh(new THREE.RingGeometry(.048,.062,8),detailMaterial("#292338"));
      rim.position.set(side*.073,.008,.183);frames.add(rim);
    }
    box(frames,.045,.014,.014,"timber",0,.008,.187);
  }
  if (look.beard)
    carve(hairstyle,"hair",[[-.235,.091,.108,.09],[-.143,.198,.193,.139],[-.093,.214,.174,.115]],"bottom");
  const fit = Math.sqrt(width);
  const legs = [],
    arms = [];
  for (const s of [-1, 1]) {
    const hip = joint(hips, `hip-${s}`, s * 0.125),
      knee = joint(hip, `knee-${s}`, 0, -0.38);
    // Overlap the rounded ends inside each hinge so bent joints stay filled.
    const thigh=carve(hip,"trousers",[
      [-.399,.088,.097,.084],[-.104,.117,.12,.125],[.018,.111,.095,.102],
    ],"bottom",limb);
    thigh.scale.x=fit;
    const cuff=bib ? .091 : look.shorts ? .049 : .066;
    const calf=carve(knee,look.shorts ? "skin" : "trousers",[
      [-.452,cuff,.066,.075],[-.15,.09,.079,.099],[.018,.085,.09,.087],
    ],"top",limb);
    calf.scale.x=fit;
    // Both heel and toe reach the same sole plane used by the stride solver.
    const shoe=carve(knee,"timber",[
      [-.065,.091,.158,.147],[-.024,.097,.158,.147],[look.shorts ? .035 : .072,.078,.019,.137],
    ]);
    shoe.position.set(0,-.455,.055);
    shoe.material=detailMaterial(look.glasses?"#99402a":look.shorts?"#355760":"#56372b");
    legs.push({ hip, knee, shoe });
    const shoulder = joint(hips, `shoulder-${s}`, s * 0.26, 0.29),
      elbow = joint(shoulder, `elbow-${s}`, 0, -0.26);
    const sleeve=carve(shoulder,"shirt",[
      [-.24,apron ? .094 : .072,.082,.078],[.008,.101,.098,.112,-s*.012],
      [.079,.052,.05,.052,-s*.061],
    ],true,limb);
    sleeve.scale.x=fit;
    if(look.shorts)cylinder(shoulder,.078,.073,.038,"plaster",0,-.235,0,6);
    carve(elbow,"skin",[
      [-.224,.039,.046,.04],[-.064,.062,.061,.067],[.036,.053,.052,.05],
    ],true,limb);
    ball(elbow, 0.065, "skin", 0, -.251, .008, [.75,1.14,.94], 0);
    arms.push({ shoulder, elbow });
  }
  const cargo = joint(hips, "carried-crate", 0, 0.14, 0.42);
  box(cargo, 0.55, 0.04, 0.4, "timber", 0, -0.15, 0);
  for (const z of [-0.19, 0.19])
    box(cargo, 0.55, 0.3, 0.035, "timberLight", 0, 0, z);
  for (const x of [-0.26, 0.26])
    box(cargo, 0.035, 0.3, 0.4, "timberLight", x, 0, 0);
  // A cloth-wrapped parcel and crossed ties read clearly from overhead.
  box(cargo,.43,.21,.29,"plaster",0,.065,0);
  box(cargo,.04,.016,.295,"teal",-.045,.175,0);
  box(cargo,.435,.015,.04,"teal",0,.18,.02);
  cargo.visible = false;
  const can = joint(hips, "watering-can", 0.26, 0.04, 0.5);
  cylinder(can, 0.13, 0.15, 0.25, "teal", 0, 0, 0, 8);
  beam(can, [0, -0.04, 0.08], [0, 0.05, 0.35], 0.04, "teal");
  can.visible = false;
  const stream = joint(can, "water");
  for (let i = 0; i < 4; i++)
    cylinder(
      stream,
      0.012,
      0.012,
      0.12,
      "glass",
      (i % 2) * 0.025 - 0.012,
      -0.15 - i * 0.12,
      0.35,
      4,
    );
  const bowl = new THREE.Group();
  cylinder(bowl,.12,.08,.06,'plaster',0,0,0,8);
  const food=ball(bowl,.07,'shirt',0,.035,0,[1,.3,1],0);
  arms[0].elbow.add(bowl);bowl.position.set(0,-.21,.07);bowl.visible=false;
  const book = new THREE.Group();
  box(book,.28,.025,.2,'teal',0,0,0);
  box(book,.24,.015,.17,'plaster',0,.018,0);
  arms[0].elbow.add(book);book.position.set(0,-.2,.08);book.visible=false;
  const axe = joint(arms[1].elbow, "woodcutting-axe", 0, -.25, 0);
  cylinder(axe, .025, .03, .65, "timberLight", 0, .22, 0, 6);
  const blade = box(axe, .07, .18, .27, "stone", 0, .5, .06);
  blade.rotation.x = -.12;
  axe.visible = false;
  const joints = [
    hips,
    head,
    ...legs.flatMap((l) => [l.hip, l.knee, l.shoe]),
    ...arms.flatMap((a) => [a.shoulder, a.elbow]),
    hemPivot,
  ];
  const rig = { root, hips, head, legs, arms, cargo, can, stream, bowl, food, book, axe, joints, hemPivot, expression, hat: !!look.hat };
  root.rig = rig;
  root.name = id;
  const i = RESIDENT_IDS.indexOf(id) - 1;
  if (i >= 0) {
    const shirt = ["#d6af52", "#397c86", "#b9684b", "#7a954d", "#967caa","#598357","#aa6037","#527fa1","#cd884b","#ab4852","#375764","#dc935f","#807a52","#80659c","#d69c39","#a45642","#437864","#c55c45","#697842","#398485","#d2694f","#4f8f6b","#e0b25a","#4d7ca6","#8a6a8f","#6f7f63","#c9744f","#5b86a8","#c99a3c","#6d9a5a","#a4577a","#4d8c93"][i],
      skin = ["#bb8055", "#8d573a", "#bd8159", "#b77b4e", "#915a3c","#82472e","#b57650","#9c6039","#603725","#a76441","#ce9067","#75442d","#d59d76","#693821","#955532","#b5744a","#ca895c","#784128","#9a5435","#c88a61","#b57650","#7c4a31","#c88a61","#a76441","#784128","#ca895c","#a8693f","#8f5636","#b87950","#9c6039","#7f4a2d","#bd8159"][i];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const hex = o.material.color.getHexString(),
        color = hex === "d3ad58" ? shirt : hex === "b87950" ? skin : hex === "496e62" ? ["#496e62","#48535b","#7e7560","#b59a6b","#a56c4d","#914934","#365463","#503940","#385356","#37585b","#926a4e","#476e71","#493933","#4e7661","#365169","#364864","#7c502e","#547a80","#444e68","#864656","#4e6b8a","#7a5b3e","#8d6f5a","#5f5a4b","#4b4a55","#54493e","#496e62","#7c502e","#4f5f7a","#864656","#4e7661","#6b6050"][i] : hex === "b68a59" && id === "bento" ? "#9a704e" : hex === "3a2a23" && look.grey ? look.grey : null;
      if (color) {
        if (!palettes.has(color)) {
          const m = o.material.clone();
          m.color.set(color);
          palettes.set(color, m);
        }
        o.material = palettes.get(color);
      }
    });
  }
  // Keep the cut planes on hair and hats. Soften only the face.
  const face=head.getObjectByName("face");
  const key=`face-${face.material.uuid}`;
  if(!palettes.has(key)){
    const smooth=face.material.clone();
    smooth.flatShading=false;
    palettes.set(key,smooth);
  }
  face.material=palettes.get(key);
  poseResident(rig, "idle", 0);
  if (look.height) sizeResident(root, look.height);
  return root;
}
// Grown figures stand this tall. Children are drawn smaller, with a head that is large for them.
const TALL = 1.72;
const GROWTH = [[0,.5],[1,.75],[2,.87],[4,1.03],[6,1.16],[8,1.28],[10,1.39],[12,1.5],[14,1.62],[16,1.7]];
export function heightAt(age) {
  const k = GROWTH.findIndex(([years]) => years > age);
  if (k < 0) return TALL;
  const [a,from] = GROWTH[k-1], [b,to] = GROWTH[k];
  return from + (to-from)*(age-a)/(b-a);
}
export function sizeResident(root, height) {
  const k = height ? height/TALL : 1;
  root.scale.setScalar(k);
  root.rig.head.scale.setScalar(1 + (1-k)*.62);
}
// Wrapped against the chest of whoever carries them.
export function babyInArms(id, sling = true) {
  const g = new THREE.Group(), {head} = createResident(id).rig;
  cloth(g,"teal",[[-.17,.2,.15],[-.07,.25,.19],[.08,.235,.19],[.2,.13,.16]]);
  ball(g,.17,"plaster",0,0,.17,[1.05,.95,.78],0);
  const strap = sling && cloth(g,"teal",[[.1,.035,.18],[.27,.035,.165],[.36,.035,.12],[.41,.035,0],[.36,.035,-.13],[.05,.035,-.16]]);
  if (strap) { strap.position.x = -.12; strap.rotation.z = -.12; }
  head.removeFromParent();
  head.position.set(.02,.17,.2);head.rotation.set(-.12,.1,-.1);head.scale.setScalar(.62);
  g.add(head);
  return g;
}
const up = new THREE.Vector3(0, 1, 0);
function reach(arm, y, z, x = arm.shoulder.position.x) {
  // Solve in the arm's vertical plane, then swing it across the body.
  const dx = x - arm.shoulder.position.x;
  const yaw = dx ? Math.atan2(dx, z) : 0;
  if (dx) z = Math.hypot(dx, z);
  const dy = y - 0.29,
    d = Math.min(0.509, Math.max(0.02, Math.hypot(dy, z)));
  arm.shoulder.rotation.x =
    -Math.atan2(z, -dy) +
    Math.acos(
      THREE.MathUtils.clamp(
        (0.26 ** 2 + d * d - 0.25 ** 2) / (2 * 0.26 * d),
        -1,
        1,
      ),
    );
  if (yaw) arm.shoulder.rotateOnWorldAxis(up, yaw);
  arm.elbow.rotation.x =
    -Math.PI +
    Math.acos(
      THREE.MathUtils.clamp(
        (0.26 ** 2 + 0.25 ** 2 - d * d) / (2 * 0.26 * 0.25),
        -1,
        1,
      ),
    );
}
const propKeys=[...neighbourhoodProps,...siteKits,'cargo','barrow','axe','can','book','bowl','cafe','terere','chimarrao','violao','football','drum','palette','brush','domino'];
const onGround = action => action==='ground-read' || action==='ground-relax' || action==='fire-sit';
const walking = action => action==='trayWalk' || action==='washWalk' || action==='walk' || action==='carry-walk' || action==='duck-walk';
const seated = action => chairPose(action) || action==='sit' || action==='toilet' || action==='dominoes';
const {smoothstep, smootherstep, lerp}=THREE.MathUtils;

function samplePose(rig,action,time,propScale,turn) {
  const {hips,legs,cargo,head}=rig;
  hips.position.set(0,.9,0);
  for (const joint of rig.joints) joint.rotation.set(0,0,0);
  if(rig.barrow)rig.barrow.visible=false;
  cargo.visible=action==='carry' || action==='carry-walk';
  rig.can.visible=action==='water';
  rig.axe.visible=action==='chop';
  const plated=!!rig.plate&&action==='walk';
  rig.bowl.visible=action==='eat' || action==='drink'||plated;
  if(rig.bowl.visible)rig.food.visible=action==='eat'||plated;
  rig.book.visible=action==='read' || action==='ground-read';
  for(const key of propKeys) {
    const prop=rig[key];
    if(prop?.visible)prop.scale.setScalar(1);
  }
  poseStride(rig,action,time);
  poseSocial(rig,action,time,reach,(portraits[rig.root.name] || portraits.resident).tilt);
  if(action==='eat'&&rig.dining)poseSocial(rig,rig.dining,time,reach,0);
  poseWork(rig,action,time,reach);
  poseSite(rig,action,time,reach,propScale);
  if(plated){
    reach(rig.arms[0],.11,.35,-.15);
    rig.bowl.position.set(0,-.21,.07);
  }
  poseLeisure(rig,action,time,reach,propScale);
  poseNeighbourhood(rig,action,time,reach);
  if(action==='read')plantFeet(rig);
  if(seated(action)) {
    for(const leg of legs)leg.shoe.quaternion.copy(hips.quaternion)
      .multiply(leg.hip.quaternion).multiply(leg.knee.quaternion).invert();
  }
  // Let the bottom of the apron ride over the raised thigh.
  const front=Math.min(legs[0].hip.rotation.x,legs[1].hip.rotation.x);
  rig.hemPivot.rotation.x=THREE.MathUtils.clamp((front+.16)*.81,-1.38,0);
  head.rotation.y+=turn;
}

function snapshot(rig) {
  return rig.joints.map(j=>({position:j.position.clone(),rotation:j.quaternion.clone()}));
}
function blendPose(rig,from,weight) {
  for(let i=0;i<rig.joints.length;i++) {
    const joint=rig.joints[i],start=from[i];
    joint.position.lerp(start.position,1-weight);
    joint.quaternion.slerp(start.rotation,1-weight);
  }
}

export function poseResident(rig,action,time,blend=1,propScale=1) {
  const from=blend<1 ? snapshot(rig) : null;
  samplePose(rig,action,time,propScale,0);
  rig.expression(action,time,time);
  if(from)blendPose(rig,from,Math.max(0,blend));
  rig.root.updateMatrixWorld(true);
}

// Walk starts and handoffs cannot wait half a second to engage. Getting up
// from the grass, on the other hand, takes longer than turning to listen.
function transitionLength(from,to) {
  if(onGround(from) && walking(to))return .62;
  if(onGround(from)!==onGround(to) || from==='rest' || to==='rest')return .78;
  if(seated(from)!==seated(to))return .52;
  if(from==='tend'||to==='tend')return .5;
  if(to==='pickup'||to==='put-down'||from==='pickup'||from==='put-down')return .185;
  if(to==='duck-walk'||from==='duck-walk')return .38;
  if(walking(to))return .205;
  if(walking(from))return .285;
  return .35;
}

function transition(rig,action) {
  const props={};
  for(const key of propKeys) {
    const item=rig[key];
    if(item?.visible)props[key]={scale:item.scale.x,position:item.position.clone(),rotation:item.quaternion.clone()};
  }
  return {
    action,elapsed:0,duration:transitionLength(rig.motion?.action,action),
    changingSeat:onGround(rig.motion?.action)!==onGround(action) ? .45
      : seated(rig.motion?.action)!==seated(action) ? .27 : 0,
    floor:soleHeight(rig),from:snapshot(rig),props,
  };
}

function blendProps(rig,motion,t,weight) {
  for(const key of propKeys) {
    const item=rig[key], old=motion.props[key];
    if(!item || (!old && !item.visible))continue;
    if(key==='cargo' && (motion.action==='pickup'||motion.action==='put-down'))continue;
    if(old && item.visible) {
      item.position.lerp(old.position,1-weight);
      item.quaternion.slerp(old.rotation,1-weight);
      item.scale.setScalar(lerp(old.scale,item.scale.x,weight));
    } else if(old) {
      const scale=old.scale*(1-smoothstep(t,0,.65));
      item.visible=scale>0;
      item.scale.setScalar(scale);
    } else {
      item.scale.multiplyScalar(smoothstep(t,.22,.95));
    }
  }
  if(rig.cargo.visible)rig.cargo.quaternion.copy(rig.hips.quaternion).invert();
  if(rig.bowl.visible && (motion.action==='eat'||rig.plate)) {
    const left=rig.arms[0];
    rig.bowl.quaternion.copy(rig.hips.quaternion).multiply(left.shoulder.quaternion).multiply(left.elbow.quaternion).invert();
  }
}

// Capture the displayed pose, including any interrupted transition. The
// target remains live, and timing depends on elapsed seconds, never frames.
export function animateResident(rig,action,time,dt,turn=0,clock=time) {
  if(rig.motion?.action!==action)rig.motion=transition(rig,action);
  const motion=rig.motion;
  motion.elapsed+=Math.max(0,dt);
  motion.time=time; // The village's sounds follow the same gesture.
  samplePose(rig,action,time,1,turn);
  rig.expression(action,time,clock);
  if(motion.elapsed<motion.duration) {
    const t=motion.elapsed/motion.duration, weight=smootherstep(t,0,1);
    const floor=lerp(motion.floor,soleHeight(rig),weight);
    blendPose(rig,motion.from,weight);
    // Move weight over the feet, tuck the knees and lean forward before
    // standing tall. Keep the shins and toes independent of the torso lean.
    if(motion.changingSeat) {
      const lean=motion.changingSeat*4*weight*(1-weight);
      rig.hips.rotation.x+=lean;
      rig.head.rotation.x-=lean*.65;
      rig.hips.position.z-=lean*.23;
      for(const leg of rig.legs) {
        leg.hip.rotation.x-=lean*1.65;
        leg.knee.rotation.x+=lean*1.3;
        leg.shoe.rotation.x-=lean*.65;
      }
    }
    rig.hips.position.y+=floor-soleHeight(rig);
    blendProps(rig,motion,t,weight);
  }
  // Other activities, including landing a canoe, reuse the plain cargo prop.
  if(!rig.cargo.visible && rig.loads && !rig.carryTool)showLoad(rig,action);
  rig.root.updateMatrixWorld(true);
}
