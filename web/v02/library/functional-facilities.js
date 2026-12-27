import {fixtureLamp} from './fixture-lamps.js';
import {stockPen} from './animal-pen.js';
import {greenhouseShell} from './greenhouse-model.js';
import {chickenCoop} from './chicken-coop.js';
import {shelterRafters} from './construction.js';
import * as THREE from 'three';
import {box,cylinder,beam,windowPane,ball} from '../workshop/models.js';
import {hipRoof,leanRoof,metalRoof,finishClayRoof} from './roof-forms.js';
import {functionalRoof} from './functional-homes.js';
import {FUNCTIONAL_PROGRAM} from './functional-program.js';

const group=()=>new THREE.Group();
// The catalog uses individual boxes and the live scene instances them.
// Share the layout, including the door openings and vent positions.
const shellMaterials=new Map();
function shellBox(root,w,h,d,color,x,y,z,opacity=1){
  const key=color+':'+opacity;
  if(!shellMaterials.has(key))shellMaterials.set(key,new THREE.MeshStandardMaterial({
    color,roughness:.9,transparent:opacity<1,opacity,depthWrite:opacity===1,side:THREE.DoubleSide,
  }));
  const part=box(root,w,h,d,'timber',x,y,z);
  part.material=shellMaterials.get(key);part.castShadow=opacity===1;
  return part;
}
const coffeeBed=new THREE.MeshStandardMaterial({color:'#b08a5a',roughness:1,flatShading:true});
const coffeeCherries=['#c9532f','#b3372c'].map(color=>new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true}));
const solarBlue=new THREE.MeshStandardMaterial({color:'#315c80',roughness:.65,flatShading:true});
function placed(g,o,x,z,y=0){o.position.set(x,y,z);g.add(o);return o;}
function bench(g,x,z,w=1.8,rotation=0,stage=2){
  const b=group();placed(g,b,x,z);b.rotation.y=rotation;
  if(stage===2)box(b,w,.1,.45,'timberLight',0,.5,0);
  for(const dx of [-w*.36,w*.36])box(b,.12,.45,.36,'timber',dx,.225,0);
}
function table(g,x,z,w=2,d=.85,h=.9){
  box(g,w,.1,d,'timberLight',x,h,z);
  for(const dx of [-w*.4,w*.4])for(const dz of [-d*.35,d*.35])box(g,.1,h,.1,'timber',x+dx,h/2,z+dz);
}
function rack(g,x,z,w=2,books=false){
  for(const dx of [-w/2,w/2])for(const dz of [-.3,.3])box(g,.08,2,.08,'timber',x+dx,1,z+dz);
  for(const y of [.35,1,1.65]){
    box(g,w,.08,.65,'timberLight',x,y,z);
    if(books)for(let n=0;n<Math.floor(w/.16)-1;n++)box(g,.1,.22+(n%3)*.04,.25,['tile','teal','earth','plaster'][n%4],x-w/2+.18+n*.16,y+.17,z);
    else for(const dx of [-w*.3,0,w*.3])box(g,.35,.25,.4,'earth',x+dx,y+.17,z);
  }
}
// Leave a real opening through the wall. The hot kitchen has ventilated
// timber shutters instead of sealed glass alongside the oven and pantry.
function windowBay(g,x,z,length,vent){
  const pier=(length-1.3)/2;
  for(const side of [-1,1]){
    box(g,.2,2.7,pier,'plaster',x,1.47,z+side*(.65+pier/2));
    box(g,.22,1.05,.075,'timber',x,1.65,z+side*.6125);
    box(g,.22,.075,1.15,'timber',x,1.65+side*.4875,z);
  }
  box(g,.2,1.005,1.3,'plaster',x,.6225,z);
  box(g,.2,.645,1.3,'plaster',x,2.4975,z);
  box(g,.38,.065,1.42,'timberLight',x,1.1,z);
  if(vent){
    for(let n=0;n<5;n++)box(g,.24,.045,1.15,'teal',x,1.28+n*.18,z).rotation.z=-Math.sign(x)*.46;
  }else{
    windowPane(box(g,.04,.9,1.15,'glass',x,1.65,z));
    box(g,.12,.9,.045,'timber',x,1.65,z);
    box(g,.12,.045,1.15,'timber',x,1.81,z);
    for(const dz of [-.82,.82])box(g,.12,.95,.3,'teal',x+Math.sign(x)*.16,1.65,z+dz);
  }
}
// Build the slab, then the actual post-and-beam skeleton, and only furnish
// the completed shelter. Construction never needs to build and discard a roof.
function shelter(g,w,d,closed,style,stage){
  box(g,w,.12,d,'stone',0,.06,0);
  if(stage!==2&&style==='warehouse')box(g,3,.12,.65,'stone',0,.06,d/2+.25);
  if(stage===0){
    for(const x of [-w/2+.12,w/2-.12])for(const z of [-d/2+.12,0,d/2-.12])
      box(g,.18,.24,.18,'timber',x,.24,z);
    return;
  }
  const postHeight=z=>style==='workshop'||style==='outdoor-classroom'?3.175-z/d*.75:style==='shed'?2.875-z/d*.45:style==='kitchen'&&z>0?2.45:2.85;
  for(const x of [-w/2+.12,w/2-.12])for(const z of [-d/2+.12,0,d/2-.12]){const h=postHeight(z);box(g,.18,h,.18,'timber',x,h/2,z);}
  for(const z of [-d/2+.12,0,d/2-.12]){
    const h=postHeight(z)-.1;beam(g,[-w/2,h,z],[w/2,h,z],.18,'timber');
    for(const side of [-1,1])beam(g,[side*(w/2-.15),h-.55,z],[side*(w/2-.7),h,z],.12,'timberLight');
  }
  if(stage===1){
    shelterRafters(g,style,w,d,postHeight);
    return;
  }
  if(closed){
    box(g,w,2.7,.2,'plaster',0,1.47,-d/2+.1);
    for(const x of [-w/2+.1,w/2-.1]){
      if(style==='kitchen'){
        windowBay(g,x,-d*.22,d*.56,true);
        box(g,.2,1,d*.44,'plaster',x,.62,d*.28);
      }else if(style==='reading-room'||style==='community-hall'){
        for(const z of [-d/4,d/4])windowBay(g,x,z,d/2,false);
      }
      else box(g,.2,2.7,d,'plaster',x,1.47,0);
    }
    // Open receiving/working frontage keeps furniture visible and leaves a
    // generous entrance, without shrinking the rest of the enclosure.
    const frontHeight=['warehouse','workshop'].includes(style)?2.7:1;
    for(const side of [-1,1])box(g,(w-2.4)/2,frontHeight,.2,'plaster',side*(w+2.4)/4,frontHeight/2+.12,d/2-.1);
  }
  const r=group();r.name='functional-roof';g.add(r);
  if(style==='workshop'){
    metalRoof(r,w+.6,d+.6,2.8,3.55);
    for(const x of [-w/2,w/2])beam(g,[x,2.8,d/2],[x,3.55,-d/2],.16,'timber');
    for(let y=2.95;y<3.5;y+=.16)box(g,w,.07,.08,'timberLight',0,y,-d/2);
  }else if(style==='warehouse'){
    r.rotation.y=Math.PI/2;functionalRoof(r,d+.5,w+.5,2.85,1.1);
  }else if(style==='kitchen'){
    const main=group();placed(r,main,0,-1.3);hipRoof(main,w+.6,5.6,2.85,1.3);
    const dining=group();placed(r,dining,0,2.5);leanRoof(dining,w+.6,3.2,2.5,3.05);
  }else if(['reading-room','community-hall'].includes(style))hipRoof(r,w+.8,d+.8,2.85,style==='community-hall'?1.7:1.2);
  else if(style==='outdoor-classroom')leanRoof(r,w+.6,d+.6,2.8,3.55);
  else if(style==='shed')leanRoof(r,w+.5,d+.5,2.65,3.1);
  else functionalRoof(r,w+.5,d+.5,2.85,Math.min(1.45,w*.18));
}
function bed(g,x,z,w,d,plant,kind='lettuce',stage=2,edges=true){
  const b=group();b.name='growing-bed';b.userData.plantedArea=w*d;placed(g,b,x,z);
  box(b,w,.12,d,'earth',0,.06,0);
  if(stage===0)return;
  if(edges)for(const dx of [-w/2-.04,w/2+.04])box(b,.08,.22,d+.16,'timberLight',dx,.11,0);
  if(edges)for(const dz of [-d/2-.04,d/2+.04])box(b,w,.22,.08,'timberLight',0,.11,dz);
  if(stage===1)return;
  const rows=Math.floor(d/.65);
  for(const dx of [-w*.27,w*.27])for(let n=0;n<rows;n++)placed(b,plant(kind),dx,-d/2+.4+n*.65,.12);
}
function fence(g,w,d,stage){
  const height=stage===0?.25:1.25;
  const nx=Math.ceil(w/2),nz=Math.ceil(d/2);
  for(const z of [-d/2,d/2])for(let n=0;n<=nx;n++){
    const x=-w/2+n*w/nx;if(z>0&&Math.abs(x)<.7)continue;
    box(g,.12,height,.12,'timber',x,height/2,z);
  }
  for(const x of [-.6,.6])box(g,.12,height,.12,'timber',x,height/2,d/2);
  for(const x of [-w/2,w/2])for(let n=1;n<nz;n++)box(g,.12,height,.12,'timber',x,height/2,-d/2+n*d/nz);
  if(stage===0)return;
  for(const y of [.4,.85,1.2]){
    box(g,w,.07,.07,'timberLight',0,y,-d/2);
    for(const side of [-1,1]){
      box(g,.07,.07,d,'timberLight',side*w/2,y,0);
      box(g,(w-1.2)/2,.07,.07,'timberLight',side*(w+1.2)/4,y,d/2);
    }
  }
  if(stage===1)return;
  // Hinged gate drawn open into the pen, leaving its 1.2 m opening legible.
  const gate=group();placed(g,gate,-.6,d/2);gate.rotation.y=Math.PI/3;
  for(const y of [.4,.85,1.2])box(gate,1.15,.07,.07,'teal',.575,y,0);
}
export const REMODELED_FACILITIES=new Set(['shed','workshop','kitchen','warehouse','reading-room','outdoor-classroom','community-hall',
  'orchard','grove','coffee','garden','greenhouse','goat_pasture','goat-pasture-empty','coop','apiary','solar_farm',
  'banana_treatment','wetland','compost','square','exercise-garden','volleyball-court','supply-0','supply-1','eco_toilet']);

export function functionalFacility(id,{plant,tree,goat,chicken},stage=2,species=null){
  if(id==='coop')return chickenCoop(chicken,stage);
  const g=group(),p=FUNCTIONAL_PROGRAM[id];
  const indoors=['shed','workshop','kitchen','warehouse','reading-room','outdoor-classroom','community-hall'];
  if(indoors.includes(id)){
    const [w,d]=p.shell;
    shelter(g,w,d,!['shed','outdoor-classroom'].includes(id),id,stage);
    if(stage<2)return g;
    if(id==='shed')fixtureLamp(g,-1.25,2.54,d/2-.12,.43,'tile',.9);
    if(['workshop','warehouse'].includes(id)){
      // Reach out past the sliding door rail to light the receiving apron.
      fixtureLamp(g,0,2.67,d/2-.12,.55,id==='warehouse'?'tile':'teal');
      // Separate work lights above the benches and storage racks.
      for(const x of [-2.3,2.3])fixtureLamp(g,x,2.65,0,.28).material.userData.indoor=true;
      for(const side of [-1,1])for(let z=-d/2+.3;z<d/2;z+=.4)box(g,.045,2.5,.32,'timberLight',side*(w/2+.025),1.37,z);
      for(const x of [-w/2+.13,w/2-.13])box(g,.13,2.7,.13,'timber',x,1.47,d/2);
    }else if(id!=='shed'&&id!=='outdoor-classroom'){
      // A pair of shaded lights fixed to the central tie beam above the tables.
      const reach=id==='kitchen'?1.3:id==='reading-room' ? .5 : .7;
      for(const side of [-1,1]){
        const lamp=fixtureLamp(g,side*(id==='reading-room'?2:2.5),2.65,0,reach,id==='kitchen'?'tile':'teal');
        lamp.material.userData.indoor=true;
      }
    }
    if(id==='workshop'){
      // Sliding workshop doors expose the actual working entrance.
      for(const x of [-1.9,1.9]){
        box(g,1.2,2.3,.1,'teal',x,1.27,d/2+.06);
        for(const y of [.35,2.15])box(g,1.15,.09,.12,'timberLight',x,y,d/2+.1);
      }
      box(g,5.4,.09,.12,'timber',0,2.55,d/2+.12);
      for(const x of [2.9,3.4]){
        box(g,.06,.65,.07,'timberLight',x,1.7,d/2+.15);
        box(g,.35,.12,.12,'stone',x,2.03,d/2+.16);
      }
      for(const x of [-2.3,2.3])table(g,x,0,2,.85,.9);
      for(const x of [-2.3,2.3])rack(g,x,-d/2+.65,2);
      table(g,-2,1.8,1.6,.8,.8);
      for(const x of [-2.3,2.3]){
        box(g,.12,.18,.3,'teal',x+.7,1.04,.2);
        box(g,.7,.035,.25,'timber',x-.3,.975,0);
      }
    }else if(id==='kitchen'){
      // Light the preparation counter from the rear beam, clear of the flue.
      fixtureLamp(g,-1,2.65,-d/2+.12,.88,'tile').material.userData.indoor=true;
      // Equipment backs onto the rear wall; two clear 1.4 m work positions
      // face it. Dining occupies the front half, outside the cooking aisle.
      for(const x of [-3,-1,1]){
        box(g,1.8,.9,.7,x===-3?'stone':'timberLight',x,.57,-3.3);
        box(g,1.8,.06,.75,'stone',x,1.05,-3.3);
      }
      const oven=new THREE.Mesh(new THREE.SphereGeometry(.75,12,7,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:'#bd7950',roughness:1,flatShading:true}));oven.position.set(-3,1.08,-3.25);oven.castShadow=true;g.add(oven);
      const mouth=cylinder(g,.28,.28,.035,'hair',-3,1.15,-2.53,10);mouth.rotation.x=Math.PI/2;
      box(g,.75,.08,.35,'stone',-3,.93,-2.5);
      for(let n=0;n<3;n++){const log=cylinder(g,.07,.07,.55,'timber',-3.3+n*.25,.3,-2.86,6);log.rotation.x=Math.PI/2;}
      box(g,.7,.05,.5,'glass',1,1.1,-3.3);
      beam(g,[1,1.1,-3.55],[1,1.4,-3.55],.055,'teal');
      rack(g,3.5,-2.5,1.8);
      for(const x of [-2.5,2.5]){
        table(g,x,1.3,2,.9,.78);
        for(const z of [.45,2.15])bench(g,x,z,1.8);
      }
      const flue=box(g,.4,3,.4,'tile',-3,3.1,-3.3);
      box(g,.65,.12,.65,'tileDark',-3,4.63,-3.3);flue.name='kitchen-flue';
    }else if(id==='warehouse'){
      for(const x of [-2,2]){
        box(g,1.5,2.35,.12,'timber',x,1.295,d/2+.06);
        for(const y of [.35,2.2])box(g,1.5,.09,.14,'timberLight',x,y,d/2+.12);
        beam(g,[x-.65,.4,d/2+.15],[x+.65,2.2,d/2+.15],.1,'timberLight');
      }
      box(g,3,.12,.65,'stone',0,.06,d/2+.25);
      for(const x of [-2.5,2.5])for(const z of [-1.7,.6])rack(g,x,z,1.8);
      box(g,1.2,.14,.8,'timberLight',2.5,.19,2.1);
      for(const x of [2.15,2.85])box(g,.5,.45,.6,'earth',x,.5,2.1);
      g.userData.shelfArea=4*3*1.8*.65;
    }else if(id==='reading-room'){
      // A book exchange faces the path, outside the central entrance.
      finishClayRoof(g,id);
      const shelf=group();placed(g,shelf,-2.55,d/2+.3);
      box(shelf,1.52,1.32,.36,'timber',0,.66,0);
      for(const y of [.36,.78,1.2]){
        box(shelf,1.54,.055,.44,'timberLight',0,y,0);
        if(y<1)for(let i=0;i<9;i++){
          const h=.21+.035*(i%4);
          box(shelf,.125,h,.17,['teal','plaster','tile','earth'][i%4],-.6+i*.15,y+.025+h/2,.16);
        }
      }
      box(shelf,1.68,.09,.68,'teal',0,1.35,.06).rotation.x=.12;
      // A painted, open-book sign hung from the lintel.
      for(const x of [-.48,.48])box(g,.05,.28,.05,'timber',x,2.68,d/2-.09);
      box(g,1.38,.5,.09,'teal',0,2.39,d/2-.09);
      for(const side of [-1,1])box(g,.43,.28,.035,'plaster',side*.21,2.38,d/2-.03).rotation.z=side*.16;
      for(const x of [-2.5,0,2.5])rack(g,x,-2.3,1.8,true);
      for(const x of [-2,2]){
        table(g,x,.5,1.8,.8,.78);
        box(g,.36,.035,.25,'plaster',x,.86,.5);
        box(g,.14,.22,.14,'teal',x+.55,.95,.5);
        for(const z of [-.3,1.3])bench(g,x,z,1.6);
      }
    }else if(id==='outdoor-classroom'||id==='community-hall'){
      if(id==='community-hall'){
        // Two strings of little festa flags hang below the front eave.
        finishClayRoof(g,id);
        for(const side of [-1,1]){
          const cord=t=>[side*(w/2-.12)*t,2.75-.23*Math.sin(t*Math.PI),d/2-.08];
          for(let i=0;i<10;i++){
            const a=cord(i/10),b=cord((i+1)/10);
            beam(g,a,b,.024,'timber');
            const flag=box(g,.3,.36,.03,['teal','plaster','shirt','tile'][i%4],
              (a[0]+b[0])/2,(a[1]+b[1])/2-.18,a[2]);
            flag.rotation.z=Math.atan((b[1]-a[1])/(b[0]-a[0]));
          }
        }
      }
      const rows=id==='community-hall'?3:2,columns=id==='community-hall'?2:1;
      for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
        const x=columns===2?(col-.5)*5:0,z=-1.8+row*2.5;
        table(g,x,z,id==='community-hall'?2:3,.8,.78);
        for(const dz of [-.8,.8])bench(g,x,z+dz,id==='community-hall'?1.8:2.8);
      }
      box(g,2.4,1.25,.1,'teal',0,1.7,-d/2+.4);
      for(let n=0;n<3;n++)box(g,1.3-n*.2,.025,.02,'plaster',-.2,1.95-n*.23,-d/2+.46);
      for(const x of [-1.3,1.3])box(g,.09,2.35,.09,'timber',x,1.175,-d/2+.4);
    }else table(g,-1,0,2,.85,.9);
    g.userData.shell=p.shell;g.userData.clearFloorArea=Number((['shed','outdoor-classroom'].includes(id)?w*d:w*d-(.4*d+.4*w-.64)).toFixed(2));
  }else if(id==='coffee'){
    // Shaded coffee: four rows of glossy shrubs under two fruit trees,
    // and a raised mesh bed where the picked cherries dry in the sun.
    const shrub=(x,z,n)=>{
      const s=group(),h=1.25+(n%3)*.15;
      cylinder(s,.035,.05,h*.5,'timber',0,h*.25,0,5);
      const body=ball(s,.5,n%2?'leaf':'leafDark',0,h*.55,0,[1,1.15,1],0);body.rotation.y=n*1.3;
      ball(s,.34,'leaf',.06,h*.95,-.04,[1,.9,1],0).rotation.y=n*.7;
      if(stage===2)for(let k=0;k<2;k++){const a=n+k*2.1;const cherry=ball(s,.07,'tile',Math.sin(a)*.42,h*(.45+k*.14),Math.cos(a)*.42,[1,1,1],0);cherry.material=coffeeCherries[k];}
      placed(g,s,x,z);
    };
    let n=0;
    for(const x of [-4.5,-1.5,1.5,4.5])for(let i=0;i<10;i++){
      const z=-4.95+i*1.1;
      // The drying bed takes the place of the last shrubs in one corner.
      if(x===4.5&&i>6)continue;
      const cx=x+((n*7)%5-2)*.05;
      if(stage===2)shrub(cx,z,n);
      else if(stage===1)cylinder(g,.21,.32,.12,'earth',cx,.06,z,7);
      else if(i===0||i===(x===4.5?6:9))box(g,.1,.45,.1,'timber',cx,.225,z);
      n++;
    }
    if(stage===0)return g;
    if(stage===2)for(const [x,z] of [[-3,-2.6],[3,1.4]]){const shade=tree('orchard',1);shade.scale.set(1.25,1.7,1.25);placed(g,shade,x,z);}
    for(const dx of [-.55,.55])for(const dz of [-1.2,1.2])box(g,.07,.8,.07,'timber',4.5+dx,.4,4.3+dz);
    box(g,1.25,.06,2.6,'timberLight',4.5,.82,4.3);
    if(stage===2){const drying=box(g,1.1,.04,2.4,'earth',4.5,.87,4.3);drying.material=coffeeBed;}
    g.userData.plantCount=n;g.userData.plantSpacing=1.1;
  }else if(['orchard','grove','supply-0','supply-1'].includes(id)){
    if(id==='supply-1'){
      if(stage<2){
        for(const x of [-.62,.62])for(const z of [-.62,.62]){
          cylinder(g,.28,.36,.1,'earth',x,.05,z,8);
          if(stage===1)cylinder(g,.035,.05,.46,'leaf',x,.29,z,7);
        }
        return g;
      }
      for(let n=0;n<12;n++){
        const a=n*2.4,r=.4+(n%3)*.35,x=Math.sin(a)*r,z=Math.cos(a)*r,h=3.2+(n%4)*.3;
        // Culms lean out of the clump, and leafy sprays droop from their upper joints.
        const lean=.10+.08*(n%3),tx=x+Math.sin(a)*h*lean,tz=z+Math.cos(a)*h*lean;
        beam(g,[x,0,z],[tx,h,tz],.085,n%3?'leaf':'leafLight');
        for(let y=.5;y<h;y+=.9)cylinder(g,.072,.072,.035,'leafLight',x+(tx-x)*y/h,y,z+(tz-z)*y/h,4);
        for(let k=0;k<4;k++){
          const t=1-k*.15,turn=a+k*2.1,px=x+(tx-x)*t,pz=z+(tz-z)*t;
          const leaf=ball(g,.42,['leaf','leafLight','leafDark'][(n+k)%3],px+Math.sin(turn)*.34,h*t-.08,pz+Math.cos(turn)*.34,[.3,.09,1.15],0);
          leaf.rotation.set(.38,turn,0,'YXZ');
        }
      }
    }else{
      const spacing=id==='grove'?3:id==='supply-0'?3:4;
      for(const x of [-spacing/2,spacing/2])for(const z of [-spacing/2,spacing/2]){
        if(stage<2){
          box(g,.075,.5,.075,'timber',x,.25,z);
          if(stage===1){
            cylinder(g,.4,.57,.12,'earth',x,.06,z,8);
            box(g,.12,.08,.12,'plaster',x,.44,z);
          }
          continue;
        }
        const item=id==='grove'?plant('banana'):tree(id==='orchard'?species||'orchard':'timber',species?(x>0)+(z>0):0);
        // Native fruit trees are kept young enough for their crowns to clear the 4 m spacing.
        if(species)item.scale.setScalar(.8);
        placed(g,item,x,z);
      }
      g.userData.plantCount=4;g.userData.plantSpacing=spacing;
    }
  }else if(id==='garden'||id==='greenhouse'){
    if(id==='garden')for(const x of [-1.5,1.5])for(const z of [-2.6,2.6])bed(g,x,z,1.2,4,plant,'lettuce',stage);
    else{
      for(const x of [-1.2,1.2])bed(g,x,0,1.2,8,plant,'lettuce',stage,false);
      greenhouseShell(g,shellBox,stage);
    }
    g.userData.plantedArea=19.2;
  }else if(['goat_pasture','goat-pasture-empty'].includes(id)){
    // p.shell is just the shed. The fence and the shed stay at their final
    // anchors from the first stake, including the gate and the offset shelter.
    const [w,d]=[11,9];fence(g,w,d,stage);
    const home=group();placed(g,home,-w/2+2,-d/2+2);shelter(home,3,3,false,'shed',stage);
    if(stage<2)return g;
    box(home,3,1.6,.12,'timberLight',0,.8,-1.5);
    box(home,.12,1.6,3,'timberLight',-1.5,.8,0);
    stockPen(g,id==='goat_pasture'?[goat(0),goat(1)]:[],true);
    g.userData.shelterArea=9;
    g.userData.outdoorPenArea=w*d-9;
  }else if(id==='apiary'){
    for(const x of [-1.1,0,1.1]){
      const h=stage===0?.24:.9;
      box(g,.12,h,.12,'timber',x,h/2,0);
      if(stage===0)continue;
      box(g,.45,.22,.45,'timberLight',x,.9,0);
      if(stage===1)continue;
      box(g,.45,.22,.45,'timberLight',x,1.15,0);
      box(g,.6,.06,.6,'tile',x,1.32,0);
      cylinder(g,.035,.035,.06,'hair',x,1.12,.25,8).rotation.x=Math.PI/2;
    }
  }else if(id==='solar_farm'){
    for(const z of [-1.8,1.8])for(const x of [-1.3,0,1.3]){
      if(stage===2){
        const p=group();p.name="solar-panel";placed(g,p,x,z,1.2);p.rotation.x=-.35;
        box(p,1.1,.07,1.8,'stone');box(p,1.02,.02,1.72,'glass',0,.045,0).material=solarBlue;
        for(const dx of [-.34,0,.34])box(p,.018,.025,1.72,'plaster',dx,.06,0);
        for(const dz of [-.55,0,.55])box(p,1.02,.025,.018,'plaster',0,.06,dz);
      }
      for(const dz of [-.65,.65]){
        // Support the underside at the actual panel-plane slope, in world Z.
        if(stage===0){
          box(g,.22,.15,.22,'stone',x,.075,z+dz);
          continue;
        }
        const height=1.2+Math.tan(.35)*dz-.055;
        box(g,.08,height,.08,'teal',x,height/2,z+dz).name='solar-support';
      }
    }
    if(stage===0)return g;
    for(const z of [-1.8,1.8])for(const dz of [-.65,.65])
      box(g,3.8,.06,.08,'stone',0,1.2+Math.tan(.35)*dz-.055,z+dz).name='solar-rail';
    if(stage===1)return g;
    box(g,.5,.7,.3,'teal',3,.35,0).name='shared-inverter';g.userData.panelArea=6*1.1*1.8;
  }else if(id==='wetland'||id==='banana_treatment'){
    const w=4,d=id==='wetland'?8:6;
    box(g,w,.2,d,'earth',0,.1,0);
    if(stage===0)return g;
    for(const x of [-w/2,w/2])box(g,.16,.35,d,'stone',x,.175,0);
    for(const z of [-d/2,d/2])box(g,w,.35,.16,'stone',0,.175,z);
    if(stage===2&&id==='wetland')for(let x=-1.5;x<=1.5;x++)for(let z=-3.3;z<3.5;z+=1.1)placed(g,plant('reed'),x,z,.2);
    else if(stage===2)for(const z of [-1.5,1.5])placed(g,plant('banana'),0,z,.2);
    for(const z of [-d/2-.4,d/2+.4]){
      cylinder(g,.15,.15,.6,'teal',1.5,.3,z,10);
      beam(g,[1.5,.45,z],[1.5,.45,z>0?d/2-.4:-d/2+.4],.12,'teal');
    }
    g.userData.effectiveBedArea=w*d;
  }else if(id==='compost'){
    for(const x of [-1.4,0,1.4]){
      const bin=group();bin.name='compost-bin';placed(g,bin,x,-.5);
      const h=stage===0?.3:1.1;
      for(const dx of [-.55,.55])for(const z of [-.55,.55])box(bin,.1,h,.1,'timber',dx,h/2,z);
      if(stage===0)continue;
      for(let y=.15;y<(stage===1?.6:1.1);y+=.2){
        for(const dx of [-.55,.55])box(bin,.08,.15,1.1,'timberLight',dx,y,0);
        box(bin,1.1,.15,.08,'timberLight',0,y,-.55);
      }
      if(stage===2)box(bin,1,.6,1,'earth',0,.3,0);
    }
    g.userData.bayVolume=3;
  }else if(id==='square'){
    cylinder(g,1.2,1.2,.04,'earth',0,.02,0,16);
    if(stage===0)return g;
    for(const [x,z,a] of [[0,-3.5,0],[0,3.5,Math.PI],[-3.5,0,Math.PI/2],[3.5,0,-Math.PI/2]])bench(g,x,z,2.4,a,stage);
    if(stage===2){
      // The lamp post shares the planter footprint, clear of the paths.
      box(g,.115,2.26,.115,'timber',1.7,1.5,3.5);
      fixtureLamp(g,1.7,2.56,3.5,-.62);
      // The benches surround a low, walkable sun mosaic. Leave all four
      // diagonal approaches open, with planters at the ends of two benches.
      cylinder(g,.41,.41,.02,'tile',0,.05,0,16);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        box(g,.20,.02,.39,i%2?'plaster':'teal',.74*Math.sin(a),.05,.74*Math.cos(a)).rotation.y=a;
      }
      for(const x of [-1.7,1.7])for(const z of [-3.5,3.5]){
        cylinder(g,.32,.22,.44,'tile',x,.22,z,9);
        cylinder(g,.34,.34,.08,'tileDark',x,.42,z,9);
        for(let i=0;i<5;i++){
          const a=i*2.4,dx=Math.sin(a)*.21,dz=Math.cos(a)*.21;
          ball(g,.23,i%2?'leafLight':'leaf',x+dx,.58,z+dz,[1,.96,1],0);
          ball(g,.085,'shirt',x+dx,.76,z+dz,[1,.85,1],0);
        }
      }
    }
    g.userData.seats=12;
  }else if(id==='exercise-garden'){
    for(const x of [-3,-2]){
      const h=stage===0?.25:1.1;
      for(const z of [-2,0])box(g,.1,h,.1,'timber',x,h/2,z);
      if(stage===2)beam(g,[x,1.1,-2],[x,1.1,0],.08,'timberLight');
    }
    const h=stage===0?.25:2.4;
    for(const x of [1,3])box(g,.12,h,.12,'timber',x,h/2,-2);
    if(stage===0)return g;
    if(stage===2)beam(g,[1,2.4,-2],[3,2.4,-2],.07,'timberLight');
    box(g,3,.1,2,'timberLight',1,.05,2);
    for(let n=0;n<4;n++)cylinder(g,.23,.25,.2,'timber',-3+n*.7,.1,2,10);
  }else if(id==='volleyball-court'){
    box(g,22,.035,14,'earth',0,.02,0);
    if(stage===0)return g;
    for(const x of [-8,8])box(g,.05,.02,8,'plaster',x,.05,0);
    for(const z of [-4,4])box(g,16,.02,.05,'plaster',0,.05,z);
    for(const z of [-4.7,4.7])cylinder(g,.06,.08,2.6,'timber',0,1.3,z,8);
    if(stage===1)return g;
    for(const y of [1.4,2.4])beam(g,[0,y,-4.7],[0,y,4.7],.025,'plaster');
    for(let z=-4.4;z<=4.4;z+=.22)beam(g,[0,1.4,z],[0,2.4,z],.008,'timber');
    for(let y=1.6;y<2.4;y+=.2)beam(g,[0,y,-4.4],[0,y,4.4],.008,'timber');
    g.userData.playingArea=128;g.userData.freeZone=3;
  }else if(id==='eco_toilet'){
    shelter(g,...p.shell,false,'gable',stage);
    if(stage<2)return g;
    for(const x of [-.8,.8])box(g,.2,2.7,2.2,'plaster',x,1.47,0);
    box(g,1.8,2.7,.2,'plaster',0,1.47,-1);
    for(const x of [-.65,.65])box(g,.5,2.7,.2,'plaster',x,1.47,1);
    box(g,.8,2.1,.07,'teal',0,1.17,1.03);
    for(const x of [-.46,.46])box(g,.09,2.2,.14,'timberLight',x,1.22,1.07);
    box(g,1.01,.09,.14,'timberLight',0,2.32,1.07);
    box(g,.06,.06,.08,'stone',.28,1.12,1.11);
    for(const z of [-1.1,1.1])for(let n=0;n<3;n++)box(g,1.5-n*.48,.07,.08,'timberLight',0,2.91+n*.12,z);
    cylinder(g,.17,.17,.05,'teal',1,3.1,-.8,8);
    box(g,.8,.6,.2,'plaster',0,2.55,1);
    cylinder(g,.1,.1,3,'teal',1,1.5,-.8,8);
    box(g,.7,.5,.08,'timber',0,.4,-1.15);
  }
  return g;
}
