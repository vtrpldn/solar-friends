import * as THREE from 'three';
import {fixtureLamp} from './fixture-lamps.js';
import {box, beam, cylinder, ball, windowPane} from '../workshop/models.js';
import {gableRoof} from './roof-forms.js';

// A small shared set of pigments for the painted timber, bunting and flowers.
// Preserve their colours through the village's matte finish and material batching.
const pigments = {jade:'#25736b', mint:'#6bafa0', marigold:'#f1ae35', rose:'#cc4462',
  blue:'#466c94', cream:'#f6e5ba'};
const paints = Object.fromEntries(Object.entries(pigments).map(([name,color])=>{
  const paint = new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true,side:THREE.DoubleSide});
  paint.userData.preserveColor=true;
  return [name,paint];
}));
function tint(mesh,colour) {
  mesh.material=paints[colour];
  return mesh;
}
function panel(g,colour,points) {
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,paints[colour]);
  mesh.castShadow=mesh.receiveShadow=true;
  g.add(mesh);
  return mesh;
}
function group(g,name,x=0,y=0,z=0) {
  const part=new THREE.Group();
  part.name=name;
  part.position.set(x,y,z);
  g.add(part);
  return part;
}
const sides=[-1,1];
const angle=i=>Math.PI*i/4;
const octagon=(i,r,h)=>[r*Math.sin(angle(i+.5)),h,r*Math.cos(angle(i+.5))];

// The coreto has a low octagonal stage, a standing-seam canopy and a separate
// vented lantern. Cantilever the two front corners to keep both drummers visible.
function musicGazebo(g,stage) {
  cylinder(g,2.86,2.86,.024,'timberLight',0,.012,0,8).rotation.y=Math.PI/8;
  // Cut each board to the octagonal footprint, then lay a narrow painted border.
  for(let i=-8;i<=8;i++){
    const z=i*.292,w=Math.min(2.56,3.58-Math.abs(z)-.147);
    box(g,w*2,.006,.277,i%5?'timberLight':'timber',0,.027,z);
  }
  for(let i=0;i<8;i++){
    const edge=group(g,'inlaid-border');
    edge.rotation.y=angle(i);
    box(edge,2.096,.006,.058,'teal',0,.033,2.502);
  }
  for(let i=0;i<8;i++) {
    if(i===0||i===7)continue;
    const [x,,z]=octagon(i,2.57,0);
    cylinder(g,.18,.23,.24,'stone',x,.12,z,8);
    if(!stage)continue;
    cylinder(g,.094,.12,2.62,'timber',x,1.51,z,8);
    beam(g,[x,2.78,z],octagon(i,2.90,2.8),.13);
    if(i===1||i===6)beam(g,[x,2.03,z],octagon(i===1?0:7,2.76,2.8),.12,'timberLight');
    if(i!==6) {
      const [xx,,zz]=octagon(i+1,2.57,0);
      for(const y of [.17,.86])beam(g,[x,y,z],[xx,y,zz],.105,y===.17?'timber':'timberLight');
      for(const t of [.2,.4,.6,.8])box(g,.068,.65,.068,'teal',x+(xx-x)*t,.50,z+(zz-z)*t);
    }
    if(stage===2) {
      for(const y of [.33,2.53])tint(cylinder(g,.136,.138,.105,'timber',x,y,z,8),'marigold');
      tint(cylinder(g,.242,.136,.16,'timber',x,2.67,z,8),'jade');
    }
  }
  if(!stage)return;
  for(let i=0;i<8;i++) {
    beam(g,octagon(i,2.89,2.8),octagon(i+1,2.89,2.8),.145);
    beam(g,octagon(i,2.89,2.81),[0,3.99,0],.09,'timberLight');
  }
  if(stage===1)return;
  // A pendant hangs from the front tie beam above the musicians.
  fixtureLamp(g,0,2.8,2.67,-.46);
  const roof=group(g,'functional-roof');
  function tier(bottom,top,h,y,colour) {
    tint(cylinder(roof,top,bottom,h,'teal',0,y+h/2,0,8),colour).rotation.y=Math.PI/8;
  }
  tier(2.98,2.98,.13,2.78,'jade');
  tier(2.99,2.99,.06,2.89,'marigold');
  tier(2.98,.69,.93,2.95,'jade');
  tier(.7,.7,.09,3.86,'cream');
  tier(.53,.53,.35,3.95,'jade');
  tier(.86,.86,.08,4.28,'marigold');
  tier(.86,.065,.47,4.36,'jade');
  for(let i=0;i<8;i++) {
    tint(beam(roof,octagon(i,2.97,2.96),octagon(i,.66,3.90),.053),'mint');
    tint(beam(roof,octagon(i,.84,4.37),[0,4.85,0],.035),'mint');
    box(roof,.1,.37,.1,'plaster',...octagon(i,.55,4.12));
    // Scalloped trim attached to the fascia, with a contrasting inset diamond.
    const edge=group(roof,'carved-trim');
    edge.rotation.y=angle(i);
    for(const x of [-.84,-.42,0,.42,.84]){
      tint(box(edge,.21,.21,.05,'plaster',x,2.78,2.74),'cream').rotation.z=Math.PI/4;
      tint(box(edge,.095,.095,.025,'plaster',x,2.772,2.77),'marigold').rotation.z=Math.PI/4;
    }
  }
  tint(ball(roof,.139,'timber',0,4.88,0,[1,1.3,1],0),'marigold');
  // A slatted sounding board, a pair of surdos and a waiting violão.
  for(let i=-6;i<=6;i++) {
    const h=1.46-.014*i*i;
    box(g,.137,h,.08,i%2?'timberLight':'timber',.15*i,h/2,-2.28);
  }
  for(const [x,r,h] of [[-.58,.33,.80],[.05,.26,.64]]) {
    const z=-1.69+Math.abs(x)*.22;
    tint(cylinder(g,r,r,h,'tile',x,h/2+.03,z),x<0?'rose':'jade');
    for(const y of [.064,h+.006])cylinder(g,r+.023,r+.023,.055,'plaster',x,y,z);
    for(let i=0;i<8;i++){
      const at=(a,b)=>[x+r*Math.cos(angle(a)),b,z+r*Math.sin(angle(a))];
      beam(g,at(i,.08),at(i+.5,h),.019,'shirt');
    }
  }
  const guitar=group(g,'violao',.70,.03,-1.84);
  guitar.rotation.set(-.24,.1,-.14);
  for(const [r,y] of [[.222,.224],[.168,.46]])ball(guitar,r,'shirt',0,y,0,[1,1,.42]);
  box(guitar,.08,.54,.062,'hair',0,.79,.016);
  box(guitar,.11,.16,.07,'timber',0,1.1,.016);
  cylinder(guitar,.068,.068,.014,'hair',0,.35,.077).rotation.x=Math.PI/2;
  box(guitar,.15,.03,.018,'hair',0,.19,.095);
}


// A timber kiosk with tiled gables and a blue-and-cream pierced screen.
// The scoreboard domino hangs from the truss above the open game table.
function dominoPavilion(g,stage) {
  box(g,5.28,.023,5.5,'stone',0,.0115,0);
  if(stage===2)for(const side of sides) {
    tint(box(g,4.56,.006,.093,'teal',0,.026,side*2.51),'blue');
    tint(box(g,.093,.006,4.94,'teal',side*2.232,.026,0),'blue');
    for(let i=-5;i<=5;i++)box(g,.167,.006,.167,'plaster',i*.39,.026,side*2.29).rotation.y=Math.PI/4;
  }
  for(const x of [-2.46,2.46])for(const z of [-2.56,0,2.56]){
    box(g,.285,.29,.285,'tileDark',x,.145,z);
    if(!stage)continue;
    box(g,.156,2.58,.156,'timber',x,1.56,z);
    beam(g,[x,2.13,z],[x*.77,2.73,z],.12,'timberLight');
    if(stage===2) {
      tint(box(g,.198,.55,.198,'teal',x,.55,z),'blue');
      box(g,.21,.08,.21,'plaster',x,.84,z);
    }
  }
  if(!stage)return;
  for(const x of [-2.46,2.46])box(g,.16,.18,5.47,'timber',x,2.72,0);
  for(const z of [-2.56,0,2.56]) {
    box(g,5.1,.166,.16,'timberLight',0,2.69,z);
    for(const side of sides) {
      beam(g,[side*2.68,2.72,z],[0,3.61,z],.128);
      beam(g,[side*1.44,2.73,z],[0,3.56,z],.094,'teal');
    }
  }
  if(stage===1)return;
  gableRoof(group(g,'functional-roof'),5.56,5.58,2.74,.93);
  for(const side of sides){
    const rail=group(g,'side-screen',side*2.46,0,-.89);
    rail.rotation.y=side*Math.PI/2;
    box(rail,3.36,.44,.16,'plaster',0,.24,0);
    box(rail,3.42,.104,.25,'timberLight',0,1,0);
    for(let i=-3;i<=3;i++) {
      tint(box(rail,.346,.346,.062,'teal',.46*i,.707,0),'blue').rotation.z=Math.PI/4;
      box(rail,.135,.135,.08,'plaster',.46*i,.707,0).rotation.z=Math.PI/4;
    }
  }
  box(g,4.84,.88,.18,'plaster',0,.46,-2.56);
  box(g,4.98,.10,.45,'timberLight',0,.934,-2.56);
  for(let i=-4;i<=4;i++){
    tint(box(g,.35,.35,.045,'teal',.5*i,.519,-2.46),'blue').rotation.z=Math.PI/4;
    box(g,.14,.14,.052,'plaster',.5*i,.519,-2.45).rotation.z=Math.PI/4;
  }
  // Ivory double-three as the kiosk's shop sign.
  const sign=group(g,'domino-sign',0,3.02,2.65);
  box(sign,1.09,.55,.08,'hair');
  box(sign,1.02,.49,.04,'plaster',0,0,.05);
  box(sign,.022,.412,.01,'hair',0,0,.075);
  for(const side of sides)for(const j of [-1,0,1])
    cylinder(sign,.048,.048,.012,'hair',side*.25+j*.129,j*.129,.076,8).rotation.x=Math.PI/2;

  fixtureLamp(g,0,2.69,2.56,-.55,'tile');
  const game=group(g,'domino-table',0,0,2);
  box(game,1.15,.08,.85,'timberLight',0,.722,0);
  tint(box(game,1.062,.008,.78,'teal',0,.766,0),'jade');
  for(const side of sides){
    for(const dz of [-.327,.327])box(game,.084,.7,.084,'timber',side*.459,.36,dz);
    const stool=group(game,'stool',side);
    cylinder(stool,.244,.223,.082,'timberLight',0,.419,0,10);
    for(let i=0;i<3;i++) {
      const a=i*2*Math.PI/3;
      beam(stool,[.19*Math.sin(a),.03,.19*Math.cos(a)],[.14*Math.sin(a),.391,.14*Math.cos(a)],.07);
    }
  }
  // Leave the near side of each player clear for their next move.
  for(const [x,z,a,n] of [[-.22,-.183,0,1],[-.151,-.062,1,2],[0,-.062,1,1],[.151,-.062,1,3],[.22,.059,0,2],[.22,.219,0,1]]){
    const tile=group(game,'domino',x,.784,z);
    tile.rotation.y=a*Math.PI/2;
    box(tile,.075,.026,.145,'plaster');
    box(tile,.07,.003,.006,'hair',0,.014,0);
    for(const side of sides)for(let i=0;i<n;i++){
      const inset=.016*(i-(n-1)/2);
      box(tile,.012,.003,.012,'hair',inset,.014,.036*side+inset);
    }
  }
}


// Fold five petals around a common centre. Tilt each spray differently so
// the blooms read from overhead as well as at a painter's eye level.
function flowers(g,x,y,z,size,seed) {
  const leaves=ball(g,size,seed%3?'leaf':'leafDark',x,y,z,[1,.85,1],0);
  leaves.rotation.y=seed;
  for(let i=0;i<3;i++){
    const a=i*2.09+seed, colour=seed%3===0?'marigold':i===2?'cream':'rose';
    const bloom=group(g,'bloom',x+size*.61*Math.sin(a),y+size*(.60+i*.13),z+size*.61*Math.cos(a));
    panel(g,'jade',[[x-.06*size,y,z-.06*size],[x+.06*size,y,z+.06*size],bloom.position.toArray()]);
    bloom.rotation.set(.65*Math.cos(a),0,-.65*Math.sin(a));
    const petals=[];
    for(let k=0;k<10;k++){
      petals.push([0,0,0]);
      for(const t of [k,k+1]) {
        const r=(t%2?.22:.50)*size;
        petals.push([r*Math.cos(t*Math.PI/5),r*.53,r*Math.sin(t*Math.PI/5)]);
      }
    }
    panel(bloom,colour,petals);
  }
}

// Both canvases face the player standing at local z=2 m. The paint sits
// just ahead of z=1.45, within the reach of the brush in the resident rig.
function easel(g,side,stage){
  const stand=group(g,'easel',side,0,1.45);
  for(const dir of sides)beam(stand,[dir*.369,.031,-.05],[dir*.039,1.765,-.095],.064,'timberLight');
  beam(stand,[0,.03,-.805],[0,1.635,-.102],.072);
  box(stand,1,.068,.185,'timber',0,.907,-.019);
  if(stage===1)return;
  // Small task lights on the easel uprights point down at the paint.
  cylinder(stand,.026,.026,.48,'teal',0,1.94,-.095,7);
  fixtureLamp(stand,0,2.16,-.095,.33,'teal',.72);
  const canvas=group(stand,'canvas',0,1.30,0);
  box(canvas,.94,.718,.058,'plaster',0,0,-.029);
  tint(box(canvas,.87,.655,.004,'plaster',0,0,.002),side<0?'mint':'cream');
  const sun=tint(cylinder(canvas,.101,.101,.004,'shirt',side*.207,.15,.007,12),'marigold');
  sun.rotation.x=Math.PI/2;
  panel(canvas,side<0?'blue':'mint',[
    [-.433,-.16,.01],[-.09,.152,.01],[.22,-.16,.01],
    [.433,-.16,.01],[.168,.062,.01],[-.12,-.16,.01],
  ]);
  tint(box(canvas,.867,.18,.004,'teal',0,-.237,.012),side<0?'jade':'blue');
  if(side<0){
    // A little white sail and its reflection on the bay.
    panel(canvas,'cream',[[.14,-.112,.018],[.14,.078,.018],[.281,-.112,.018]]);
    box(canvas,.208,.043,.008,'tile',.199,-.142,.018);
    box(canvas,.119,.019,.008,'plaster',.189,-.24,.018);
  }else{
    box(canvas,.255,.163,.007,'plaster',-.134,-.093,.018);
    panel(canvas,'rose',[[-.308,-.017,.023],[-.14,.098,.023],[.026,-.017,.023]]);
    box(canvas,.056,.095,.006,'teal',-.178,-.126,.025);
    box(canvas,.024,.142,.01,'timber',.23,-.09,.021);
    ball(canvas,.099,'leafDark',.23,.03,.022,[1,1.42,.1],0);
  }
  for(let i=0;i<3;i++)
    tint(cylinder(stand,.035,.042,.056,'teal',.20+i*.095,.972,.014,7),['blue','marigold','rose'][i]);
}

function paintingGarden(g,stage){
  // A vine-laden timber pergola behind a pair of open-air studios.
  for(const side of sides) {
    const bed=group(g,'flower-bed',side*2.32,0,-.65);
    box(bed,.87,.125,3.42,'earth',0,.0625,0);
    for(const d of sides){
      box(bed,.08,.21,3.5,'timber',d*.454,.105,0);
      box(bed,.83,.21,.08,'timber',0,.105,d*1.711);
    }
    for(const z of [-2.12,-.48]){
      box(g,.147,stage?2.39:.35,.147,'timber',side*1.95,stage?1.195:.175,z);
      if(stage)beam(g,[side*1.95,1.82,z],[side*1.44,2.34,z],.096,'timberLight');
    }
    if(!stage)continue;
    box(g,.147,.14,2.20,'timber',side*1.95,2.35,-1.30);
    easel(g,side,stage);
    if(stage===1)continue;
    for(let i=0;i<7;i++){
      const z=-2.10+i*.47;
      flowers(g,side*2.32+.095*Math.sin(i),.38+.084*Math.cos(i),z,.33,side+i);
    }
    beam(g,[side*1.95,.12,-2.12],[side*1.84,2.39,-2.1],.084,'leafDark');
    for(let i=0;i<4;i++)flowers(g,side*(1.92+.12*Math.sin(i)),.64+i*.535,-2.08,.31,i+1);
  }
  if(!stage)return;
  for(let i=-3;i<=3;i++)box(g,4.62,.114,.125,'timberLight',0,2.47,-1.30+.324*i);
  if(stage===1)return;
  for(let i=0;i<11;i++)flowers(g,-2.07+i*.421,2.535,-1.96+.189*Math.sin(i),.395,1+i%2);
  for(let i=0;i<5;i++)flowers(g,1.94+.081*Math.cos(i),2.53,-1.76+i*.364,.33,i+1);
  // Hang drying studies against the trellis. Peg corners to the line.
  beam(g,[-1.95,1.89,-2.1],[1.95,1.89,-2.1],.021);
  for(const i of [-1,0,1]){
    const sheet=group(g,'drying-study',i*1.05,1.534,-2.08);
    box(sheet,.726,.707,.023,'plaster');
    for(const dir of sides)box(sheet,.038,.102,.062,'timberLight',dir*.253,.338,0);
    tint(box(sheet,.62,.58,.012,'teal',0,0,.013),['blue','mint','marigold'][i+1]);
    tint(cylinder(sheet,.14,.14,.012,'tile',i*.103,.07,.027,10),i?'cream':'rose').rotation.x=Math.PI/2;
    panel(sheet,'jade',[[-.306,-.281,.041],[-i*.229,.061,.041],[.306,-.281,.041]]);
  }
  box(g,2.44,.105,.52,'timberLight',0,.764,-1.33);
  for(const x of [-.88,.88])box(g,.105,.72,.433,'timber',x,.369,-1.33);
  for(const [i,colour] of ['rose','jade','marigold'].entries()){
    tint(cylinder(g,.118,.086,.177,'tile',-.918+i*.295,.899,-1.33,8),colour);
    if(i===0)for(const side of sides)beam(g,[-.918,.917,-1.33],[-.918+side*.109,1.192,-1.33],.03,'timber');
  }
  box(g,.51,.056,.403,'plaster',.732,.845,-1.33).rotation.y=.16;
}


// Strings follow the sag of their cord. Each paper flag folds out along the
// centre crease and has a V cut out of the hem, like festa junina bandeirinhas.
function bunting(g,rotation,seed) {
  const row=group(g,'bandeirinhas');
  row.rotation.y=rotation;
  // Shorter side runs keep the front poles off the central dance sightline.
  const start=seed===1?-1.55:-2.62, end=seed===3?1.55:2.62;
  const cord=t=>[start+(end-start)*t,3.71-1.38*t*(1-t),-2.62];
  const colours=['rose','marigold','blue','cream','jade'];
  for(let i=0;i<13;i++) {
    beam(row,cord(i/13),cord((i+1)/13),.022);
    const a=cord((i+.097)/13),b=cord((i+.903)/13);
    const c=cord((i+.5)/13),z=c[2]+.082*Math.sin(i*3.55+seed);
    const left=[a[0],a[1]-.416,z],right=[b[0],b[1]-.416,z];
    const peak=[c[0],c[1]-.252,z+.062];
    panel(row,colours[(i+seed)%5],[a,left,peak,a,peak,c,c,peak,b,b,peak,right]);
  }
}
function danceCourtyard(g,stage) {
  box(g,5.44,.016,5.44,'earth',0,.008,0);
  for(const x of sides)for(const z of [-2.62,1.55]){
    const pole=group(g,'lantern-post',x*2.62,0,z);
    cylinder(pole,.126,.172,.28,'stone',0,.14,0,8);
    if(!stage)continue;
    cylinder(pole,.053,.084,3.71,'timber',0,1.935,0,8);
    if(stage===2){
      for(const y of [.34,3.73])tint(cylinder(pole,.091,.091,.12,'teal',0,y,0,8),'jade');
      // Faceted paper lanterns, capped with a narrow bamboo hoop.
      const paper=windowPane(tint(cylinder(pole,.23,.084,.296,'plaster',0,3.942,0,6),'marigold'));
      paper.material.userData.fixtureLamp=true;
      paper.material.userData.paperLantern=true;
      tint(cylinder(pole,.084,.23,.21,'plaster',0,4.195,0,6),'rose');
      cylinder(pole,.102,.102,.043,'timber',0,4.32,0,6);
    }
  }
  if(!stage)return;
  for(let i=0;i<18;i++){
    const z=.28*(i-8.5),joint=1.39*Math.sin(i*1.31);
    for(const d of sides)box(g,2.494-joint*d,.012,.271,(i+d)%4?'timberLight':'timber',(joint+d*2.51)/2,.022,z);
  }
  if(stage===1)return;
  // A painted eight-point compass rose flush with the wooden dance floor.
  for(let i=0;i<8;i++){
    const ray=(a,r)=>[Math.sin(angle(a))*r,.033,Math.cos(angle(a))*r];
    const tip=ray(i,i%2?1.28:1.74),origin=ray(0,0);
    for(const d of sides){
      panel(g,d<0?'cream':i%2?'rose':'jade',[tip,ray(i+.5*d,.57),origin]).castShadow=false;
    }
  }
  for(let i=0;i<4;i++){
    const border=group(g,'inlaid-edge');
    border.rotation.y=i*Math.PI/2;
    tint(box(border,4.82,.006,.06,'teal',-.03,.031,-2.377),'jade');
    if(i!==2)bunting(g,i*Math.PI/2,i);
  }
  // A folded concertina on the rear bench, ready for the next song.
  const bench=group(g,'accordion-bench',0,0,-2.56);
  box(bench,1.6,.094,.48,'timberLight',0,.462,0);
  for(const x of [-.61,.61])box(bench,.114,.42,.397,'timber',x,.221,0);
  const accordion=group(bench,'accordion',-.17,.769,0);
  box(accordion,.44,.409,.274,'hair');
  for(let i=-4;i<=4;i++)box(accordion,.023,.451,.32,'tile',i*.049,0,0);
  for(const x of [-.306,.306])tint(box(accordion,.18,.52,.395,'tile',x,0,0),'rose');
  for(let i=-3;i<=3;i++){
    box(accordion,.122,.056,.025,'plaster',.307,.063*i,.207);
    if(i%3)box(accordion,.064,.019,.027,'hair',.332,.063*i+.026,.228);
    box(accordion,.036,.03,.024,'plaster',-.33+(i%2)*.026,.05*i,.206);
  }
}

import {places} from './free-time.js';
function pastime(g,id,stage){
  const pitch=id==='campo-varzea',covered=places[id][3];
  if(pitch){
    box(g,13.6,.04,9.6,'leaf',0,.01,0);
    for(const side of [-1,1]){
      for(const z of [-4.1,4.1]){
        cylinder(g,.035,.045,1.16,'timberLight',6*side,.6,z);
        box(g,.38,.26,.045,side<0?'tile':'shirt',5.8*side,1,z);
      }
      for(const z of [-2.7,2.7])box(g,2.1,.018,.056,'plaster',side*4.95,.05,z);
      box(g,.056,.018,5.4,'plaster',side*3.9,.05,0);
      box(g,12,.02,.065,'plaster',0,.04,4*side);
      box(g,.065,.02,8,'plaster',6*side,.04,0);
      for(const z of [-1.5,1.5])box(g,.12,1.95,.12,'plaster',6*side,1,z);
      if(stage){
        box(g,.12,.12,3.1,'plaster',6*side,2,0);
        for(let k=-5;k<=5;k++)beam(g,[side*6,2,k*.27],[side*6.73,.05,k*.27],.019,'plaster');
      }
    }
    if(stage===2){
      box(g,.06,.02,8,'plaster',0,.04,0);
      for(let j=0;j<16;j++)box(g,.07,.02,.49,'plaster',1.21*Math.cos(j*Math.PI/8),.045,1.21*Math.sin(j*Math.PI/8)).rotation.y=-j*Math.PI/8;
    }
    return;
  }
  for(let i=-7;i<=7;i++)box(g,5.75,.08,.374,i%2?'timberLight':'timber',0,.018,i*.384);
  if(covered){
    for(const x of [-2.57,2.57])for(const z of [-2.53,2.56]){
      box(g,.18,2.73,.18,'timber',x,1.37,z);
      box(g,.25,.45,.25,'teal',x,.28,z);
      if(stage)beam(g,[x,2.05,z],[x*.66,2.71,z],.097,'timberLight');
    }
    if(stage===2){
      if(id==='coreto'){
        cylinder(g,.12,2.98,1.17,'tile',0,3.31,0,8);
        ball(g,.16,'shirt',0,3.99,0);
        bunting(g,Math.PI,0);
        g.children.at(-1).position.y=-1.04;
        for(const x of sides){
          beam(g,[2.58*x,2.73,2.54],[1.02*x,2.84,2.54],.09,'timber');
          for(let j=0;j<6;j++)box(g,.09,.83,.08,'teal',x*2.57,.55,-2.22+j*.55);
          box(g,.13,.12,3.53,'plaster',x*2.57,1,-.87);
        }
      }else for(const side of [-1,1]){
        const roof=box(g,3.13,.132,5.94,id==='redario'?'leaf':'tile',1.44*side,3.19,0);
        roof.rotation.z=-side*.32;
        if(id==='atelie'){
          tint(roof,'jade');
          for(const z of [-1.25,1.25]){
            const skylight=group(g,'skylight',side*1.43,3.3,z);
            skylight.rotation.z=-side*.32;
            box(skylight,1.84,.078,1.41,'plaster');
            for(const dx of sides)box(skylight,.81,.06,1.24,'glass',dx*.44,.05);
          }
        }
        if(id==='redario'){
          for(let j=0;j<6;j++){
            const fringe=box(g,.46,.07,5.92,j%2?'leaf':'leafLight',side*(.26+j*.49),3.77-j*.16,0);
            fringe.rotation.z=-side*.32;
          }
        }
        for(let i=-7;i<=7;i++)beam(g,[0,3.73,.397*i],[side*2.92,2.77,.397*i],.065,id==='redario'?'leafLight':'tileLight');
      }
    }
  }
  if(!stage)return;
  if(stage===2 && id!=='deck-banho')for(const x of sides){
    const z=id==='cineclube'?-1.89:.35;
    cylinder(g,.31,.22,.41,'tile',x*2.38,.26,z,8);
    flowers(g,x*2.38,.58,z,.4,x+3);
  }
  if(id==='cineclube'){
    for(const x of [-2.56,2.56])box(g,.16,3.17,.16,'timber',x,1.59,-2.4);
    box(g,5,.035,.12,'timber',0,3.1,-2.4);
    if(stage===2){
      for(const [j,x] of [-2.46,-.82,.82,2.46].entries()){
        tint(box(g,1.06,.047,.93,'tile',x,.087,2),['marigold','rose','blue','jade'][j]);
        for(const s of sides)box(g,.054,.012,.91,'plaster',x+s*.46,.117,2);
      }
      for(const x of sides){
        box(g,.32,1.48,.18,'tile',x*2.27,1.12,-2.28);
        for(let j=0;j<5;j++)box(g,.26,.27,.18,'tile',x*2.23,1.91+j*.24,-2.27).scale.x=1+j*.5;
      }
      box(g,4.88,2.55,.07,'plaster',0,1.74,-2.4);
      box(g,.55,.88,.52,'timber',0,.46,.53);
      box(g,.57,.27,.42,'hair',0,1.02,.55);
      cylinder(g,.097,.13,.2,'glass',0,1.04,.27).rotation.x=1.57;
    }
  }else if(id==='redario'){
    for(const x of [-1,1]){
      for(const sign of [-1,1])box(g,.105,1.55,.105,'timber',x+sign*.885,.8,2);
      for(let j=-5;j<=5;j++){
        const cloth=box(g,.19,.048,.76,x<0?'tile':'teal',x+j*.16,.63+j*j*.026,2);
        cloth.rotation.z=Math.atan(.325*j);
      }
    }
  }else if(id==='casa-jogos'||id==='atelie'){
    for(const x of [-1.4,1.4]){
      box(g,1.97,1.9,.47,'timber',x,1,-2.37);
      if(stage===2)for(let j=0;j<3;j++)for(let k=0;k<8;k++)
        box(g,.18,.34+.1*Math.sin(k),.22,['teal','tile','shirt'][(j+k)%3],x-.75+.214*k,.52+j*.56,-2.04);
    }
    if(id==='casa-jogos'){
      box(g,1.12,.09,.84,'teal',0,.78,2);
      box(g,.28,.76,.32,'timber',0,.39,2);
      box(g,.105,.05,.144,'plaster',0,.85,2);
    }else for(const x of [-1,1]){
      beam(g,[x-.41,0,.73],[x,1.84,.7],.09,'timber');
      beam(g,[x+.41,0,.73],[x,1.84,.7],.09,'timber');
      box(g,.9,.78,.06,'plaster',x,1.23,.76);
      ball(g,.24,x<0?'tile':'leaf',x,1.21,.8,[1,1,.12]);
    }
  }else if(id==='coreto'){
    for(let i=-4;i<=4;i++)box(g,.12,1,.12,'teal',i*.55,.55,-2.5);
    box(g,5.1,.12,.2,'plaster',0,1.06,-2.5);
    cylinder(g,.47,.44,.57,'tile',-1,.37,-1,10);
    cylinder(g,.47,.47,.06,'plaster',-1,.68,-1,10);
  }else{
    for(const side of [-1,1]){
      box(g,.14,1.1,.14,'timber',side*2.6,.59,-2.5);
      box(g,.14,1.1,.14,'timber',side*2.6,.59,1);
      box(g,.1,.12,3.6,'timber',side*2.6,1.11,-.75);
    }
    if(id==='mirante'){
      for(const x of sides){
        for(let j=0;j<6;j++)box(g,.08,.99,.08,'timber',x*2.59,.55,-2.32+j*.57);
        box(g,.26,1.1,.26,'stone',x*2.58,.58,-2.53);
        ball(g,.19,'shirt',x*2.58,1.26,-2.53);
      }
      for(let j=-3;j<=3;j++)box(g,.09,1,.08,'timber',j*.61,.56,-2.5);
      box(g,5.3,.15,.16,'timber',0,1.1,-2.5);
      cylinder(g,.09,.18,1.23,'stone',0,.69,-.65);
      cylinder(g,.19,.13,1.19,'teal',0,1.41,-.65).rotation.x=1.91;
    }else if(stage===2){
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        box(g,.18,.12,.13,i%4?'tile':'plaster',-2.55,.76,-.65+.4*Math.cos(a)).position.y+=.4*Math.sin(a);
      }
      for(let j=0;j<9;j++)box(g,.37,.055,.18,j%2?'plaster':'teal',2.59,1.2,-1.38+.17*j);
      box(g,.08,.71,1.51,'teal',2.45,.85,-.7);
      box(g,.63,.44,.51,'glass',1.61,.31,-1.89);
      box(g,.68,.07,.56,'plaster',1.61,.56,-1.89);
      for(let i=0;i<3;i++)box(g,1.8,.13,.4,'timberLight',0,.14+i*.12,-2.55+i*.4);
      for(const x of [-.8,.8])box(g,.07,1.18,.07,'stone',x,.63,-2.52);
    }
  }
}
const venues={
  ...Object.fromEntries(Object.keys(places).map(id=>[id,(g,stage)=>pastime(g,id,stage)])),
  'music-gazebo':musicGazebo,
  'painting-garden':paintingGarden,
  'domino-pavilion':dominoPavilion,
  'dance-courtyard':danceCourtyard,
};
export function createLeisureVenue(id,stage) {
  if(!Object.hasOwn(venues,id))return null;
  const g=new THREE.Group();
  venues[id](g,stage);
  return g;
}
