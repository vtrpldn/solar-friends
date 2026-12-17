import {HOME_DESIGN_BY_ID} from './home-designs.js';
import * as THREE from 'three';
import { box, beam, gable, windowPane, cylinder, ball } from '../workshop/models.js';
import {hipRoof,leanRoof,gableRoof,finishClayRoof} from './roof-forms.js';
import { FUNCTIONAL_LAYOUTS, HOME_CHARACTER } from './functional-layouts.js';

// Roof courses retain their physical spacing as the building grows. This is
// deliberately not a stretched legacy roof (whose tile courses would elongate).
export function functionalRoof(g,w,d,eave=2.85,rise=1.45) {
  gableRoof(g,w,d,eave,rise);
}
function window(g,x,z,rotation=0,shutters='teal') {
  const f=new THREE.Group();f.position.set(x,1.65,z);f.rotation.y=rotation;g.add(f);
  box(f,1.1,1.05,.12,'timber');windowPane(box(f,.96,.91,.14,'glass',0,0,.035));
  // Narrow wooden dividers silhouette against the lit glass.
  box(f,.042,.91,.04,'timber',0,0,.116);
  box(f,.96,.042,.04,'timber',0,.16,.116);
  for(const side of [-1,1]) {
    box(f,.34,.98,.07,shutters,side*.72,0,.08);
    for(let n=0;n<5;n++)box(f,.31,.035,.08,'timberLight',side*.72,-.36+n*.18,.1);
  }
  box(f,1.25,.08,.24,'timberLight',0,-.56,.06);
}
const pairedWings=[[4,-3,.95],[6,2,1.4]];
function roofFrame(g,w,d,type,rise=1.3,sharedLeftBeam=false){
  if(type==='side-gable'){
    const turn=new THREE.Group();turn.rotation.y=Math.PI/2;g.add(turn);roofFrame(turn,d,w,'front-gable',rise);return;
  }
  if(type==='twin-gable'){
    for(const [width,x,h] of pairedWings){
      const wing=new THREE.Group();wing.position.x=x;g.add(wing);
      roofFrame(wing,width,d,'front-gable',h,x>0);
    }
    return;
  }
  for(const x of sharedLeftBeam?[w/2]:[-w/2,w/2])beam(g,[x,2.85,-d/2],[x,2.85,d/2],.14,'timber');
  if(type.startsWith('hip')){
    const rx=Math.max(0,(w-d)/2),rz=Math.max(0,(d-w)/2);
    for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])beam(g,[x,2.85,z],[Math.sign(x)*rx,4.15,Math.sign(z)*rz],.12,'timberLight');
    if(rx||rz)beam(g,[-rx,4.15,-rz],[rx,4.15,rz],.14,'timber');
  }else for(const z of [-d/2,0,d/2]){
    beam(g,[-w/2,2.85,z],[w/2,2.85,z],.14,'timber');
    for(const side of [-1,1])beam(g,[side*w/2,2.85,z],[0,2.85+rise,z],.12,'timberLight');
  }
}
// The same deck and posts carry through from the frame to the finished house.
function veranda(body,w,d,depth,character,stage){
  const porch=new THREE.Group();porch.position.z=d/2;body.add(porch);
  const posts=[1.3,w/2-.2],z=depth-.15;
  if(w>9)posts.splice(1,0,(posts[0]+posts[1])/2);
  box(porch,w,.12,depth,'stone',0,.06,depth/2);
  for(const side of [-1,1])for(const x of posts)box(porch,.16,2.28,.16,'timber',side*x,1.26,z);
  box(porch,w,.18,.18,'timber',0,2.49,z);
  if(stage===1)return;

  const canopy=new THREE.Group();canopy.position.z=depth/2;porch.add(canopy);
  leanRoof(canopy,w+.4,depth+.4,2.5,2.95);
  box(porch,1.5,.1,.45,'timberLight',-w/2+1.2,.63,depth-.5);
  for(const x of [-w/2+.6,-w/2+1.8])box(porch,.12,.46,.38,'timber',x,.35,depth-.5);
  for(const side of [-1,1])for(let i=1;i<posts.length;i++){
    const start=posts[i-1],span=posts[i]-start,bays=Math.ceil(span/.4);
    box(porch,span,.1,.1,character.shutters,side*(start+span/2),.95,z);
    for(let j=1;j<bays;j++)box(porch,.055,.78,.055,'timberLight',side*(start+span*j/bays),.51,z);
  }
  if(character.screen){
    const x=-w/2+.2;
    for(let z=.2;z<depth;z+=.22)box(porch,.07,1.6,.07,'timberLight',x,1.1,z);
    for(const y of [.3,1.9])box(porch,.12,.1,depth-.2,'timber',x,y,depth/2);
  }
}
function gallery(body,w,d,doorX,fullWidth,stage){
  // Frame the actual doorway. The ranch shelters one bay, the longhouse
  // continues the gallery across the full front of the house.
  const posts=[-w/2+.5,doorX-1.2,doorX+1.2];
  if(fullWidth)posts.push(w/2-.5);
  const width=posts.at(-1)-posts[0]+.4,center=(posts[0]+posts.at(-1))/2;
  for(const x of posts)box(body,.14,2.28,.14,'timber',x,1.14,d/2+.75);
  box(body,width,.14,.14,'timber',center,2.35,d/2+.75);
  if(stage===1)return;

  const canopy=new THREE.Group();canopy.position.set(center,0,d/2+.35);body.add(canopy);
  leanRoof(canopy,width,1.1,2.35,2.75);
  const seat=(posts[0]+posts[1])/2;
  box(body,2,.1,.45,'timberLight',seat,.5,d/2+.4);
  for(const dx of [-.7,.7])box(body,.12,.45,.35,'timber',seat+dx,.225,d/2+.4);
}
export function functionalHome(id,stage=2) {
  const l=FUNCTIONAL_LAYOUTS[id],character=HOME_CHARACTER[id],g=new THREE.Group(),[w,d]=l.shell;
  const doorX=character.doorX, design=HOME_DESIGN_BY_ID[id];
  const terracePosts=design?Array.from({length:Math.ceil((d-.4)/3)+1},(_,i)=>-d/2+.2+i*(d-.4)/Math.ceil((d-.4)/3)):[-d/2+.2,d/2-.2];
  const body=new THREE.Group();g.add(body);
  // Front (+Z) verandas and side terraces occupy their own reserved cells.
  body.position.z=l.verandaDepth?-l.verandaDepth/2:0;
  if(l.terrace)body.position.x=-1;
  g.userData={shellArea:w*d,occupants:l.occupants,exteriorOnly:true};
  box(body,w,.16,d,'stone',0,.08,0);
  if(stage===0) {
    for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])box(body,.08,.5,.08,'timber',x,.25,z);
    return g;
  }
  if(l.verandaDepth)veranda(body,w,d,l.verandaDepth,character,stage);
  if(id==='home-longhouse'||character.gallery)gallery(body,w,d,doorX,id==='home-longhouse',stage);
  if(stage===1) {
    for(const x of [-w/2+.1,w/2-.1])for(const z of [-d/2+.1,0,d/2-.1])box(body,.14,2.7,.14,'timber',x,1.5,z);
    roofFrame(body,w,d,character.roof,character.rise||(character.roof==='side-gable'?1.1:1.45));
    if(l.terrace)for(const z of terracePosts)for(const x of [w/2-.8,w/2+.8])box(g,.14,2.5,.14,'timber',x,1.25,z);
    return g;
  }
  const wall=id.startsWith('adobe')||id==='home-shared'?'earth':'plaster';
  const wallMaterial=new THREE.MeshStandardMaterial({color:character.wall,roughness:1,flatShading:true});
  wallMaterial.userData.houseWall=true;
  function masonry(width,height,depth,x,y,z){const m=box(body,width,height,depth,wall,x,y,z);m.material=wallMaterial;m.userData.ownedMaterial=true;return m;}
  for(const x of [-w/2+.1,w/2-.1])masonry(.2,2.7,d,x,1.51,0);
  masonry(w-.4,2.7,.2,0,1.51,-d/2+.1);
  const leftWidth=w/2+doorX-.7,rightWidth=w/2-doorX-.7;
  masonry(leftWidth,2.7,.2,-w/2+.2+leftWidth/2,1.51,d/2-.1);
  masonry(rightWidth,2.7,.2,w/2-.2-rightWidth/2,1.51,d/2-.1);
  masonry(1,.6,.2,doorX,2.56,d/2-.1);
  const door=box(body,1,2.1,.065,character.shutters,doorX,1.21,d/2-.065);door.name='entrance-door';
  for(const x of [-.54,.54])box(body,.08,2.18,.24,'timberLight',doorX+x,1.25,d/2-.07);
  box(body,1.16,.08,.24,'timberLight',doorX,2.34,d/2-.07);
  box(body,.05,.05,.08,'tileLight',doorX+.34,1.12,d/2);
  if(!l.verandaDepth)box(body,1.4,.12,.5,'stone',doorX,.06,d/2+.15);
  // Open shutters reach .89 m on either side of a window. Leave room for
  // the lamp on the left and the door hood braces on both sides.
  const count=Math.max(2,Math.floor(w/2.7));
  const frontWindows=design
    ? Array.from({length:count},(_,i)=>-w/2+1.2+i*(w-2.4)/(count-1)).filter(x=>x<doorX-1.8||x>doorX+1.64)
    : [Math.min(-w*.3,doorX-1.8),Math.max(w*.3,doorX+1.64)];
  for(const x of frontWindows)window(body,x,d/2+.015,0,character.shutters);
  for(const side of [-1,1])for(const z of [-d*.25,d*.2])window(body,side*(w/2+.015),z,side*Math.PI/2,character.shutters);
  // Low masonry skirting grounds the wall without covering the reserved yard.
  for(const x of [-w/2,w/2])box(body,.06,.22,d,'earth',x,.25,0);
  box(body,w,.22,.06,'earth',0,.25,-d/2);
  const roofGroup=new THREE.Group();roofGroup.name='functional-roof';body.add(roofGroup);
  function pitched(parent,width,depth,rise=1.3){
    const end=gable(parent,width,depth,2.86,rise-.01);end.material=wallMaterial;
    functionalRoof(parent,width+.3,depth+.5,2.85,rise);
  }
  if(character.roof.startsWith('hip'))hipRoof(roofGroup,w+.6,d+.6,2.85,1.3);
  else if(character.roof==='side-gable'){
    const turned=new THREE.Group();turned.rotation.y=Math.PI/2;roofGroup.add(turned);pitched(turned,d,w,character.rise||1.1);
  }else if(character.roof==='twin-gable'){
    for(const [width,x,rise] of pairedWings){
      const wing=new THREE.Group();wing.position.x=x;roofGroup.add(wing);pitched(wing,width,d,rise);
    }
    box(roofGroup,.16,.12,d+.5,'tileDark',-1,2.9,0);
  }else pitched(roofGroup,w,d,character.rise||1.45);
  if(character.roof==='hip-porch'){
    const porch=new THREE.Group();porch.position.set(doorX,0,d/2+.5);body.add(porch);
    leanRoof(porch,2.8,1.2,2.35,2.8);
    for(const x of [-1.2,1.2])box(porch,.13,2.4,.13,'timber',x,1.2,.5);
    for(const x of [-2.3,2.3]){
      box(body,1.3,.1,.45,'timberLight',x,.5,d/2+.35);
      for(const dx of [-.45,.45])box(body,.12,.45,.35,'timber',x+dx,.225,d/2+.35);
    }
  }
  if(id==='house'||id==='home-gable'||id==='home-cottage'||character.hood){
    const hood=new THREE.Group();hood.position.set(doorX,0,d/2+.35);body.add(hood);leanRoof(hood,character.hood||1.7,.9,2.35,2.65);
    for(const side of [-1,1])beam(body,[doorX+side*.7,2,d/2],[doorX+side*.7,2.4,d/2+.6],.07,'timber');
  }
  if(l.terrace){
    box(g,2,.1,d,'stone',w/2,.05,0);
    for(const z of terracePosts)for(const x of [w/2-.8,w/2+.8])box(g,.14,2.5,.14,'timber',x,1.25,z);
    for(const x of [w/2-.8,w/2+.8])box(g,.14,.16,d,'timber',x,2.45,0);
    for(let z=-d/2;z<=d/2;z+=.6)box(g,2.15,.1,.14,'timberLight',w/2,2.58,z);
    box(g,.5,.1,1.8,'timberLight',w/2+.4,.5,-1.5);
    for(const z of [-2.1,-.9])box(g,.4,.45,.12,'timber',w/2+.4,.225,z);
    for(let n=0;n<7;n++)ball(g,.3,'leaf',w/2+.65,2.65+(n%2)*.07,-3+n*.65,[1,.25,1.4],0);
  }
  if(character.roof==='front-gable'){
    box(body,.65,.5,.06,'timber',0,3.35,d/2);
    for(let y=3.18;y<3.6;y+=.1)box(body,.58,.035,.08,'timberLight',0,y,d/2+.04);
  }
  if(id.startsWith('adobe'))for(let x=-w/2+.35;x<w/2;x+=.7)box(body,.1,.12,.5,'timber',x,2.78,d/2-.05);
  if(character.cornerTrim)for(const x of [-w/2+.06,w/2-.06])for(const z of [-d/2+.06,d/2-.06])box(body,.16,2.7,.16,'plaster',x,1.51,z);
  if(character.weatherboard)for(let y=.45;y<1.1;y+=.16){
    for(const side of [-1,1])box(body,.05,.13,d,'timberLight',side*(w/2+.025),y,0);
    box(body,w,.13,.05,'timberLight',0,y,-d/2-.025);
  }
  if(character.flowerBox)for(const x of frontWindows){
    box(body,1.25,.24,.3,'timber',x,.92,d/2+.15);
    for(let n=0;n<5;n++)ball(body,.13,'leaf',x-.45+n*.22,1.1,d/2+.18,[1,.6,1],0);
  }
  // An entrance herb pot and wall-mounted light make the threshold legible.
  const potX=doorX+1.1,potZ=d/2+.3,ground=l.verandaDepth ? .12 : 0;
  cylinder(body,.23,.17,.4,'tile',potX,ground+.2,potZ,8);
  for(let n=0;n<5;n++)ball(body,.16,'leaf',potX+Math.sin(n*2.4)*.12,ground+.5+(n%2)*.08,potZ+Math.cos(n*2.4)*.12,[1,.8,1],0);
  // Mount on the lintel, clear of shutters and porch braces.
  box(body,.23,.065,.23,'teal',doorX,2.36,d/2+.13);
  windowPane(box(body,.16,.14,.14,'plaster',doorX,2.26,d/2+.15)).material.userData.porchLamp=true;
  finishClayRoof(g,id);
  return g;
}
