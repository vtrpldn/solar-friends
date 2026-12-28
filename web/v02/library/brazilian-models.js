import {INDUSTRY} from "./industry-defs.js";
import {EVERYDAY_PLACES} from "./everyday-defs.js";
import {everydayModel} from "./everyday-models.js";
import * as THREE from 'three';
import {ball, beam, box, cylinder, shapeCrown} from '../workshop/models.js';
import {gableRoof} from './roof-forms.js';

const sides = [-1, 1];
const colours = {
  lime: '#f1e8cd', cement: '#c9bfad', pale: '#d3cbb8', cool: '#c2beb0',
  blue: '#337c88', indigo: '#32475a', ochre: '#e7a340', bean: '#8d3840',
  adobe: '#a87650', adobeDry: '#c39a6b', clay: '#a5694a', clayLight: '#c08a68', block: '#b58a5c', blockLight: '#c7a274',
  brick: '#a3533a', brickLight: '#bd6a49',
  guava: '#ee6643', straw: '#cfaa6c', moss: '#558342', jungle: '#357050',
};
const paints = Object.fromEntries(Object.entries(colours).map(([key, color]) => {
  const material = new THREE.MeshStandardMaterial({color, roughness: 1, flatShading: true, side: THREE.DoubleSide});
  material.userData.preserveColor = true;
  return [key, material];
}));
const glazing = new THREE.MeshStandardMaterial({
  color: '#98ded9', transparent: true, opacity: .24, depthWrite: false, roughness: .3,
});
function dye(mesh, key) {
  mesh.material = paints[key];
  return mesh;
}
function part(g, x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  g.add(p);
  return p;
}

// The notched slab leaves the tank outside the collection surface. Joints,
// curbs and both rows of gutter follow the same downhill grade.
function calcadao(g, stage) {
  const grade = .023;
  const level = z => .19 + (5.96 - z) * grade;
  function slab(left, right, back, front, height, colour) {
    const mid = (front + back) / 2;
    const top = level(mid) + (colour ? height : 0);
    const tile = box(g, right-left, height, front-back, 'stone', (left+right)/2, top-height/2, mid);
    // Preserve the grade in scene exports and keep the base on the ground.
    const geo = new THREE.BufferGeometry().copy(tile.geometry);
    tile.geometry.dispose();
    tile.geometry = geo;
    const pos = geo.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const y = !colour && pos.getY(i)<0 ? -tile.position.y : pos.getY(i) - grade*pos.getZ(i);
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    if (colour) dye(tile, colour);
  }
  const tank = part(g, 7.06, 0, 4.06);
  cylinder(tank, 1.82, 1.86, .13, 'stone', 0, .065, 0, 32);
  slab(-8.96, 5.18, -5.96, 5.96, .18);
  slab(5.18, 8.96, -5.96, 2.18, .18);
  if (!stage) return;

  // A shallow cement lip keeps runoff inside the apron.
  for (const [x, end] of [[-8.89, 5.96], [8.89, 2.18]]) {
    beam(g, [x, level(-5.88), -5.88], [x, level(end), end], .13, 'plaster');
  }
  box(g, 17.89, .13, .13, 'plaster', 0, level(-5.88), -5.88);
  for (const [left, right, cols, front, rows] of [[-8.82, 5.18, 5, 5.61, 6], [5.18, 8.82, 2, 1.83, 4]]) {
    const w = (right-left)/cols, d = (front+5.81)/rows;
    for (let i=0; i<cols; i++) for (let j=0; j<rows; j++) {
      const x = left+i*w, z = -5.81+j*d;
      slab(x+.018, x+w-.018, z+.018, z+d-.018, .04, ['pale','cement','pale','cool','cement'][(i*7+j*3+i*j)%5]);
    }
    const y = level(front);
    box(g, right-left, .035, .32, 'glass', (left+right)/2, y+.02, front+.17);
    box(g, right-left, .1, .07, 'stone', (left+right)/2, y+.048, front+.31);
    if (stage===2) {
      for (let x=left+.08; x<right; x+=.21) box(g, .052, .035, .3, 'stone', x, y+.058, front+.16);
    }
  }
  cylinder(tank, 1.73, 1.73, 1.08, 'plaster', 0, .66, 0, 32);
  if (stage===1) return;

  // Whitewash, blue water line and a shallow segmented lid over a buried tank.
  dye(cylinder(tank, 1.75, 1.75, .95, 'plaster', 0, .75, 0, 32), 'lime');
  for (const y of [.25, 1.13]) dye(cylinder(tank, 1.77, 1.77, y===.25 ? .23 : .075, 'teal', 0, y, 0, 32), 'blue');
  dye(cylinder(tank, .44, 1.82, .41, 'plaster', 0, 1.43, 0, 32), 'pale');
  for (let i=0; i<16; i++) {
    const a = i*Math.PI/8, x = Math.cos(a), z = Math.sin(a);
    beam(tank, [.42*x, 1.64, .42*z], [1.8*x, 1.23, 1.8*z], .035, 'plaster');
  }
  cylinder(tank, .46, .46, .11, 'glass', 0, 1.65, 0, 16);
  dye(cylinder(tank, .5, .5, .075, 'teal', 0, 1.74, 0, 16), 'blue');
  for (const x of [-.13,.13]) box(tank,.034,.1,.034,'glass',x,1.82,0);
  box(tank,.29,.04,.04,'glass',0,1.87,0);

  for (const z of [1.99,5.67]) {
    // Two screened settling boxes feed the cistern just above ground.
    const h = level(z)+.01;
    box(g, .53, .4, .5, 'stone', 5.06, h, z);
    box(g, .58, .07, .56, 'teal', 5.06, h+.23, z);
    beam(g, [5.26, h+.06, z], [6.21, h+.02, z>4 ? 5.3 : 2.71], .16, 'glass');
  }
  // Hand pump with a hinged lever and downturned spout.
  cylinder(tank,.12,.17,.76,'teal',-.98,1.73,.67);
  beam(tank,[-.98,2.12,.67],[-1.7,1.85,.67],.095,'timber');
  beam(tank,[-.98,1.96,.67],[-.98,1.89,1.19],.085,'glass');
  cylinder(tank,.06,.06,.16,'glass',-.98,1.82,1.19);
}

function seedHouse(g, stage) {
  box(g, 5.1, .18, 4.95, 'stone', 0, .09, -.175);
  box(g, 4.99, .05, 4.85, 'earth', 0, .205, -.175);
  box(g, 1.62, .12, .54, 'stone', 0, .06, 2.56);
  for (const side of sides) for (const z of [-2.29, 1.23]) {
    const x = side*2.29;
    box(g,.38,.29,.38,'tileDark',x,.36,z);
    if (!stage) continue;
    box(g,.2,2.27,.2,'timber',x,1.63,z);
    beam(g,[x,2.06,z],[x-side*.62,2.65,z],.14,'timberLight');
  }
  if (!stage) return;
  box(g,4.68,2.45,.24,'plaster',0,1.45,-2.3);
  for (const side of sides) {
    const x = 2.3*side;
    box(g,.23,2.45,2.02,'plaster',x,1.45,-1.22);
    box(g,.255,.55,2.06,'teal',x,.5,-1.22);
    box(g,.19,.2,4.08,'timber',x,2.62,-.55);
    for (const z of [-2.34,1.24]) beam(g,[0,3.61,z],[2.59*side,2.52,z],.15);
  }
  for (const z of [-2.34,1.24]) box(g,4.86,.21,.17,'timber',0,2.59,z);
  box(g,.16,.17,4.25,'timber',0,3.57,-.55);
  if (stage===1) return;

  const roof = part(g,0,0,-.55);
  roof.name = 'functional-roof';
  gableRoof(roof,5.58,4.26,2.5,1.18);
  // Slatted frontão, with a sprouting seed picked out in ochre on blue.
  for (let i=-7; i<=7; i++) {
    const h = .91 - Math.abs(i)*.118;
    box(g,.248,h,.096,'teal',i*.277,2.68+h/2,1.3);
  }
  dye(cylinder(g,.435,.435,.085,'teal',0,2.99,1.425,16),'blue').rotation.x = Math.PI/2;
  dye(ball(g,.115,'shirt',0,2.77,1.48,[1,.65,.5],0),'ochre');
  dye(box(g,.038,.3,.035,'shirt',0,2.96,1.49),'lime');
  for (const side of sides) {
    dye(ball(g,.16,'shirt',side*.13,3.05,1.48,[1.18,.52,.39],0),'ochre').rotation.z = side*.58;
    // Recessed louvres keep the sides ventilated under the eaves.
    box(g,.05,1.06,1.19,'teal',2.425*side,1.7,-1.24);
    box(g,.057,.866,.99,'glass',2.448*side,1.7,-1.24);
    for (let j=0; j<4; j++) box(g,.136,.078,1.04,'timberLight',2.482*side,1.39+j*.213,-1.24).rotation.z = -side*.41;
    box(g,.236,.081,1.305,'tileDark',2.455*side,1.173,-1.24);
    box(g,.26,.12,.26,'teal',2.29*side,.56,1.23);

    // Keep the two racks near the open front so the colour-coded seed
    // collection can be seen from the overhead play camera.
    const rack = part(g,side*1.51,.23,.85);
    const pigments = ['bean','straw','ochre','moss','guava','indigo'];
    for (const x of [-.65,.65]) box(rack,.085,1.82,.41,'timber',x,.91,0);
    for (let row=0; row<3; row++) {
      const y = .18+row*.546;
      box(rack,1.42,.072,.48,'timberLight',0,y,0);
      for (let j=0; j<3; j++) {
        const x = (j-1)*.39, index = (row*2+j*5+side+1)%6, h = .265+.043*(index%3);
        dye(cylinder(rack,.135,.145,h,'shirt',x,y+.04+h/2,0,7),pigments[index]);
        dye(cylinder(rack,.066,.134,.087,'shirt',x,y+.083+h,0,7),pigments[index]);
        box(rack,.14,.071,.14,'teal',x,y+.154+h,0);
        dye(box(rack,.145,.073,.03,'plaster',x,y+.18,.127),'lime');
      }
    }
  }
  // Filled sacks and a woven peneira for sorting at the porch.
  for (const [x,z,h] of [[-2.02,1.6,.84],[-1.22,1.89,.64],[-1.88,2.12,.55]]) {
    dye(ball(g,.31,'earth',x,.23+h*.455,z,[1,h*1.72,.86],0),'straw');
    cylinder(g,.17,.105,.16,'plaster',x,.23+h,z,8);
    cylinder(g,.134,.134,.057,'timber',x,.17+h,z,8);
  }
  box(g,1.31,.09,.61,'timberLight',1.52,1,1.88);
  for (const x of [1.04,2]) for (const z of [1.68,2.08]) box(g,.1,.76,.1,'timber',x,.61,z);
  cylinder(g,.337,.3,.11,'earth',1.36,1.1,1.9,12);
  dye(cylinder(g,.29,.29,.017,'shirt',1.36,1.15,1.9,12),'ochre');
  for (let i=0; i<6; i++) ball(g,.044,'tileDark',1.36+.14*Math.cos(i),1.18,1.9+.108*Math.sin(i),[1.4,.72,1],0);
}

function solarDryer(g, stage, contents) {
  for (const side of sides) {
    const x = side*1.16;
    for (const [z,h] of [[-1.35,1.95],[-.64,1.95],[1.31,.61]]) {
      cylinder(g,.19,.23,.16,'stone',x,.08,z,8);
      if (stage) box(g,.116,h-.12,.116,'timber',x,(h+.12)/2,z);
    }
    if (stage) {
      beam(g,[x,.33,-.65],[x,.62,1.3],.09);
      beam(g,[x,1.28,-.66],[x,.59,1.35],.117);
    }
  }
  if (!stage) return;
  for (const [z,y] of [[-1.35,1.89],[-.64,.49],[1.3,.56]]) box(g,2.44,.127,.118,'timber',0,y,z);
  const collector = part(g,0,.93,.35);
  collector.rotation.x = Math.atan2(.69,2.01);
  for (const side of sides) box(collector,.089,.31,2.18,'timberLight',side*1.19,.127,0);
  box(collector,2.38,.065,2.13,'timber',0,0,0);
  if (stage===1) return;

  // Air enters the low screen, travels over the black absorber and fruit,
  // rises through mesh racks and escapes past the rain cap.
  dye(box(collector,2.32,.038,2.12,'glass',0,.051,0),'indigo');
  box(collector,2.32,.197,.036,'glass',0,.15,1.058);
  for (let i=-9; i<=9; i++) box(collector,.039,.19,.043,'teal',i*.12,.15,1.092);
  for (const x of [-1.145,0,1.145]) box(collector,.07,.07,2.23,'teal',x,.289,0);
  for (const z of [-1.06,-.07,1.08]) box(collector,2.34,.065,.08,'timber',0,.29,z);
  for (const side of sides) {
    const x = side*.575;
    for (const row of [-1,1]) {
      const z = -.065+.47*row;
      box(collector,1.03,.044,.846,'earth',x,.093,z);
      for (const edge of [-.49,.49]) box(collector,.045,.093,.86,'timberLight',x+edge,.14,z);
      if (contents==='empty') continue;
      for (let i=-1; i<=1; i++) for (let j=-1; j<=1; j++) {
        const px = x+i*.297, pz = z+j*.263+.02*Math.sin(i+j);
        const pigment = contents==='dry_corn' ? ((i+j)%2?'ochre':'straw') : side===1 ? (row===1?'guava':'straw') : (row===1?'ochre':'bean');
        dye(cylinder(collector,.111,.118,.036,'shirt',px,.142,pz,8),pigment);
        if (row===1) dye(cylinder(collector,.045,.045,.012,'shirt',px,.164,pz,6),'straw');
      }
    }
  }
  const pane = box(collector,2.26,.018,2.14,'glass',0,.295,0);
  pane.material = glazing;
  pane.castShadow = false;
  // A pair of fine glints on each half of the glazing.
  for (const side of sides) for (const offset of [0,.094]) {
    const shine = dye(box(collector,.036-.2*offset,.004,.7-2*offset,'plaster',side*.57+offset,.309,.48),'lime');
    shine.rotation.y = -.71;
    shine.castShadow = false;
  }

  const cabinet = part(g,0,0,-1);
  box(cabinet,2.41,1.43,.073,'timberLight',0,1.24,-.375);
  box(cabinet,2.37,.78,.067,'timber',0,.9,.357);
  for (const side of sides) {
    box(cabinet,.077,1.39,.75,'timberLight',side*1.18,1.23,0);
    for (let j=0; j<3; j++) {
      const y = 1.481+j*.168;
      box(cabinet,1.07,.132,.7,'teal',side*.55,y,0);
      box(cabinet,.28,.061,.097,'timberLight',side*.55,y,.38);
    }
    for (let j=0; j<5; j++) box(cabinet,.027,.047,.52,'glass',side*1.227,1.04+j*.127,0);
  }
  box(cabinet,2.6,.107,.99,'teal',0,2,0);
  box(cabinet,2.47,.068,.92,'timberLight',0,1.924,0);
  dye(cylinder(cabinet,.153,.158,.708,'glass',.71,2.394,0,10),'indigo');
  cylinder(cabinet,.204,.204,.125,'glass',.71,2.701,0,10);
  cylinder(cabinet,.03,.298,.154,'teal',.71,2.84,0,10);
}

// Broad leaves fold along the midrib, with a bent tip silhouetted against
// the path. The much smaller cowpea leaves only need two triangles.
function leaf(g, x, y, z, angle, length, width, lift, drop, colour) {
  const a = Math.cos(angle), b = Math.sin(angle);
  const p = (along, across, h) => [x+a*along-b*across, y+h, z+b*along+a*across];
  const start = [x,y,z], middle = p(.54*length,0,lift), end = p(length,0,lift-drop);
  const points = [];
  for (const sign of sides) {
    const shoulder = p(.4*length,sign*width,lift-width*.55);
    if (length<.5) {
      points.push(...start,...shoulder,...end);
      continue;
    }
    const tip = p(.84*length,sign*width*.62,lift-drop*.64-width*.31);
    points.push(...start,...shoulder,...middle,...middle,...shoulder,...tip,...middle,...tip,...end);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,paints[colour]);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

function fruitTree(g, x, z, h, jabuticaba) {
  const tree = part(g,x,0,z);
  cylinder(tree,.1,.19,h*.74,'timber',0,h*.37,0,8);
  for (let i=0; i<5; i++) {
    const a = 2.4*i, dx = Math.cos(a), dz = Math.sin(a);
    const y = h*(.69+i*.047), radius = i===4 ? 0 : .99-i*.085;
    beam(tree,[0,h*.39,0],[dx*radius,y,dz*radius],.125);
    const crown = ball(tree,1,i%2?'leaf':'leafDark',dx*radius,y,dz*radius,[1.12,.89,1.07],1);
    shapeCrown(crown,i+x);
    if (jabuticaba) {
      // Jabuticabas cluster on the trunk and lower forks.
      for (let j=0; j<3; j++) {
        dye(ball(tree,.075,'glass',dx*.155,.94+i*.26+j*.13,dz*.155,[1,1,1],0),'indigo');
      }
    } else {
      for (const shift of [-.34,.12,.43]) {
        dye(ball(tree,.149,'shirt',dx*(radius+.87)-dz*shift,y-.583,dz*(radius+.87)+dx*shift,[1,1.16,1],0),'ochre');
      }
    }
  }
}
function banana(g, x, z, h) {
  cylinder(g,.13,.245,h,'leaf',x,h/2,z,7);
  for (let i=0; i<10; i++) {
    leaf(g,x,h-.22+i*.023,z,2.4*i,1.56-i*.065,.293,.37+i*.099,1.07-i*.098,i%3?'jungle':'moss');
  }
  beam(g,[x,h-.14,z],[x+.42,h-.45,z+.48],.087,'leafDark');
  cylinder(g,.055,.034,.66,'leafDark',x+.42,h-.77,z+.48,6);
  for (let i=0; i<3; i++) {
    dye(cylinder(g,.155,.24-i*.023,.159,'shirt',x+.42,h-.54-i*.147,z+.48,8),'ochre');
  }
  dye(ball(g,.11,'tile',x+.42,h-1.16,z+.48,[1,1.89,1],0),'bean');
}
function quintal(g, stage, growth=4) {
  // An open fence, a winding footpath and four staggered mulched beds.
  for (let i=0; i<14; i++) {
    const x = i<=8 ? -4.45+i*1.11 : -4.45;
    const z = i<=8 ? -4.44 : -4.44+(i-8)*1.72;
    cylinder(g,.068,.103,stage ? 1.06 : .22,'timber',x,stage ? .53 : .11,z,6);
  }
  if (stage) for (const y of [.41,.84]) {
    box(g,9,.09,.075,'timberLight',0,y,-4.44);
    box(g,.075,.09,8.68,'timberLight',-4.45,y,-.14);
  }
  for (let i=0; i<13; i++) {
    const x = Math.sin(i*.6)*.42;
    const paver = cylinder(g,.637,.68,.038+i%3*.003,'earth',x,.022,4.31-i*.637,7);
    paver.scale.set(.91,1,.78);
    paver.rotation.y = i*.71;
  }
  for (const [x,z,length,angle] of [[2.5,3.2,3.21,.14],[2.66,1.38,3.19,.1],[-2.31,-.37,3.36,-.12],[-1.64,3.48,2.86,-.23]]) {
    const bed = part(g,x,0,z);
    bed.rotation.y = angle;
    box(bed,length,.168,1.21,'timber',0,.084,0);
    if (!stage) continue;
    dye(box(bed,length-.06,.058,1.13,'earth',0,.186,0),'straw');
    for (const edge of [-1,1]) box(bed,length,.108,.1,'timberLight',0,.169,edge*.57);
    if (stage===1 || !growth) continue;
    const shoots=part(bed,0,.205,0);
    shoots.scale.setScalar(.25+.1875*growth);
    for (let i=-2; i<=2; i++) {
      const dx = i*length/5/shoots.scale.x;
      const h = .419+.136*Math.cos(i*z);
      for (const sign of sides) {
        const dz = sign*.253/shoots.scale.z;
        beam(shoots,[dx,0,dz],[dx+.03,h,dz],.033,'leafDark');
        for (let j=0; j<4; j++) {
          leaf(shoots,dx,h-.2+j*.058,dz,j*2.4+z+i*sign,.416,.19,.184,.046,(j+i)%3?'moss':'jungle');
        }
        if (growth===4 && i%2) beam(shoots,[dx,h,dz],[dx+.167,h-.2,dz+.036],.056,'shirt');
      }
    }
  }
  for (const [x,z] of [[-2.34,-2.64],[2.43,-1.55],[-3.25,1.56],[.06,-3.08]]) {
    cylinder(g,.83,.92,.132,'earth',x,.066,z,11);
    if (stage===2) for (let i=0; i<7; i++) {
      leaf(g,x,.135,z,i*2.4+x,1.09-i*.066,.266,.4+i*.065,.29,i%2?'moss':'jungle');
    }
  }
  if (stage!==2) return;
  fruitTree(g,-2.34,-2.64,4.94,true);
  fruitTree(g,2.43,-1.55,3.7,false);
  banana(g,-3.25,1.56,2.76);
  banana(g,.06,-3.08,2.26);
  // Papaya-coloured blooms and runners soften the fence line.
  for (let i=0; i<9; i++) {
    const x = -4.15+i*.912, y = .32+.32*Math.sin(i*.69)**2;
    for (let j=0; j<4; j++) {
      leaf(g,x,.06,-4.11,j*.77+.35,.66,.206,y,.14,(i+j)%2?'moss':'jungle');
    }
    dye(ball(g,.124,'tile',x,y+.072,-3.83,[1,.8,1],0), i%2?'ochre':'guava');
  }
  // A hoe left alongside the harvesting basket at the path entrance.
  cylinder(g,.367,.26,.41,'timberLight',1.37,.205,4.4,10);
  cylinder(g,.309,.306,.017,'timber',1.37,.41,4.4,10);
  for (const y of [.09,.29]) cylinder(g,.284+y*.28,.287+y*.28,.038,'earth',1.37,y,4.4,10);
  beam(g,[1.73,.113,4.64],[2.97,.23,4.07],.075,'timberLight');
  box(g,.21,.11,.368,'glass',1.77,.074,4.625).rotation.y = .43;
}

export function createBrazilianFacility(id, stage=2, production) {
  const g = new THREE.Group();
  if(INDUSTRY[id]){industryModel(g,id,stage,production);return g;}
  if(EVERYDAY_PLACES[id]){everydayModel(g,id,stage,production,{dye,part});return g;}
  const draw = {calcadao, 'seed-house': seedHouse, 'solar-dryer': solarDryer, quintal}[id];
  draw(g, stage, production);
  return g;
}

// `drying` is goods:rows on the floor:courses in the stacks (see growth-look.js). The catalog
// shows a full floor.
function industryModel(g,id,stage,drying=''){
  const [goods='brick',floorRows,courses=0]=drying?drying.split(':'):[];
  const width=INDUSTRY[id].size[0]*2-.6;
  box(g,width,.12,3.4,'earth',0,.06,0);
  for(const z of sides)box(g,width,.12,.13,'stone',0,.15,z*1.62);
  if(!stage)return;
  const roof=['carpentry','weaving','drying-rack','earthworks'].includes(id);
  if(roof){
    for(const x of sides)for(const z of sides)
      box(g,.14,2.35,.14,'timber',x*(width/2-.28),1.28,z*1.25);
    if(stage===2)gableRoof(g,width+.25,3.55,2.35,.65);
  }
  const plank=(x,y,z,w,d)=>box(g,w,.1,d,'timberLight',x,y,z);
  // Raw earth dries from a damp brown to a pale buff, a row at a time.
  const tones=goods==='block'?['block','blockLight']:goods==='clay'?['clay','clayLight']:['adobe','adobeDry'];
  const blocks=(y,n,filled=n)=>{for(let i=0;i<filled;i++)for(let j=0;j<4;j++)
    dye(box(g,.52,.16,.28,'earth',(i-(n-1)/2)*.6,y,(j-1.5)*.38),tones[(i+(j>>1))%2]);};
  // Bricks set on edge in crossed courses, with air between them.
  const stack=(x,z,levels,length)=>{for(let level=0;level<levels;level++){
    const along=level%2,n=along?2:Math.max(2,Math.floor(length/.3));
    for(let i=0;i<n;i++)dye(along?box(g,length,.2,.2,'earth',x,.3+level*.21,z+(i-.5)*.28)
      :box(g,.17,.2,.5,'earth',x+(i-(n-1)/2)*(length-.17)/(n-1),.3+level*.21,z),tones[along?0:i%2]);
  }};
  if(id==='kiln'){
    for(let i=0;i<(stage===1?3:9);i++){
      const r=1.33-Math.max(0,i-4)*.16;
      dye(cylinder(g,r-.04,r,.21,'tile',0,.23+i*.21,0,14),i%2?'brick':'brickLight');
    }
    if(stage===2){
      cylinder(g,.32,.5,.9,'tile',0,2.34,0,10);
      dye(box(g,.65,.6,.25,'stone',0,.43,1.29),'indigo');
      for(let i=-1;i<=1;i++)box(g,.14,.14,.7,'timber',i*.18,.22,1.34);
    }
  }else if(id==='adobe-yard'){
    for(const z of [-1,0,1])plank(0,.19,z,4.9,.68);
    if(stage===2){
      blocks(.32,8,+(floorRows??8));
      // Cured bricks wait along the back edge, clear of the drying boards.
      if(+courses)for(const x of [-1.35,1.35])stack(x,-1.27,+courses,2.3);
    }
  }else if(id==='bamboo-tank'){
    dye(box(g,4.95,.76,1.85,'stone',0,.5,0),'blue');
    if(stage===2){
      dye(box(g,4.65,.05,1.57,'glass',0,.89,0),'cool');
      for(let i=-3;i<=3;i++)beam(g,[-2.14,.94,i*.21],[2.14,.94,i*.21],.14,'timberLight');
    }
  }else{
    for(const x of sides)for(const z of sides)box(g,.13,.86,.13,'timber',x*1.12,.56,z*.65);
    plank(0,1,0,2.65,1.65);
    if(stage===1)return;
    if(id==='drying-rack'){
      for(const y of [.4,1.58])plank(0,y,0,2.65,1.65);
      const rows=+(floorRows??4);
      if(goods==='poles'||goods==='straw')for(const y of rows>2?[.54,1.14,1.72]:[1.14])for(let i=0;i<6;i++)
        dye(box(g,2.5,.1,.1,'timberLight',0,y,(i-2.5)*.24),goods==='poles'?i%2?'moss':'straw':'straw');
      else for(const y of +courses?[1.14,1.72]:[.54,1.14,1.72])blocks(y,4,rows);
      if(+courses)stack(0,0,Math.min(3,+courses),2.3);
    }else if(id==='press'){
      for(const x of sides)dye(box(g,.16,1.25,.26,'stone',x*.68,1.6,0),'blue');
      dye(box(g,1.52,.18,.55,'stone',0,2.17,0),'blue');
      cylinder(g,.1,.1,.67,'stone',0,1.79,0);
      beam(g,[0,2.23,0],[1.4,2.75,0],.1,'timber');
      dye(box(g,1.17,.24,.6,'earth',0,1.24,0),'block');
      if(+floorRows)for(let i=0;i<+floorRows*2;i++)dye(box(g,.5,.18,.3,'earth',(i-2.5)*.56,.22,1.2),'block');
      if(+courses)stack(0,-1.2,+courses,2.3);
    }else if(id==='weaving'){
      for(let i=-8;i<=8;i++)box(g,.09,1.25,.06,'timberLight',i*.12,1.61,0);
      for(let i=0;i<8;i++)dye(box(g,2.22,.1,.06,'earth',0,1.1+i*.14,.06),i%3?'straw':'blue');
    }else if(id==='earthworks')blocks(1.14,4);
    else{
      for(let i=0;i<5;i++)plank(0,1.1+i*.11,0,2.2-i*.17,.43);
      for(let i=-1;i<=1;i++)dye(box(g,.72,.56,.59,'timber',i*.84,.42,1.2),id==='sorting'?'blue':'ochre');
    }
  }
}
