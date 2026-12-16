import * as THREE from 'three';

// Share the clay glazes across sites so the whole beach can be batched.
const materials = new Map();
const ochre = '#d8a046', bark = '#804a2d', straw = '#ffe1a1';
const jade = '#348b79', leaf = '#509743', lime = '#a0bd49', shade = '#23634d';
const slate = '#656980', indigo = '#20294b', coral = '#ed5429';

function part(group, geometry, color, x=0, y=0, z=0) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({
    color, roughness: 1, flatShading: true, side: THREE.DoubleSide,
  }));
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function facets(group, color, points) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return part(group, geometry, color);
}
function oval(g, color, x, y, z, width, height, depth) {
  const stone = part(g, new THREE.IcosahedronGeometry(1,0), color, x,y,z);
  stone.scale.set(width,height,depth);
  return stone;
}

// A frond has a slim folded spine. Each pair of blades flares away
// from the spine, then folds down, leaving little gaps at the fringe.
function frond(g, crown, angle, reach, arch, end, color) {
  const cos = Math.cos(angle), sin = Math.sin(angle), points = [];
  function point(t, side=0, fall=0) {
    const span = reach*t;
    return [
      crown.x + cos*span - sin*side,
      crown.y + arch*4*t*(1-t) + end*t - fall,
      crown.z + sin*span + cos*side + .22*t*t,
    ];
  }
  for (let i=0; i<9; i++) {
    const t = i/9, next = (i+1)/9;
    const a = point(t), b = point(next);
    for (const side of [-1,1]) {
      const width = .25 * reach * Math.sin((t+.055)*Math.PI);
      const root = point(t, side*.038, .021);
      const joint = point(t+.10, side*width*.68, width*.16);
      const tip = point(t+.13+width*.24, side*width, width*(.6+.12*Math.sin(i+angle)));
      points.push(...a,...root,...b, ...a,...b,...joint, ...a,...joint,...tip);
    }
  }
  facets(g,color,points);
}
function palm(g, x, z, height, bend, size, phase) {
  // The base leans over the surf but the growing tip turns upright.
  const ring = (t, i, r) => [
    x + bend*t + r*Math.cos(i*Math.PI/3),
    height*t,
    z + (1-(1-t)**2)*size + r*Math.sin(i*Math.PI/3),
  ];
  const trunk = [], scars = [];
  const girth = t => size*(.235 - .105*t + (t === 0 ? .1 : 0));
  for (let j=0; j<11; j++) {
    const low = j/11, high = (j+1)/11;
    const waist = girth(high) - size*.026;
    for (let k=0; k<6; k++) {
      for (const [faces, a, b, r, s] of [
        [trunk,low,high-.011,girth(low),waist],
        [scars,high-.011,high,waist,girth(high)],
      ]) {
        const p = ring(a,k,r), q = ring(a,k+1,r), u = ring(b,k,s), v = ring(b,k+1,s);
        faces.push(...p,...u,...q,...q,...u,...v);
      }
    }
  }
  facets(g,ochre,trunk);
  facets(g,bark,scars);
  const crown = new THREE.Vector3(...ring(1,0,0));
  oval(g,shade,crown.x,height-.03,crown.z,.24*size,.23*size,.24*size);
  for (let i=0; i<10; i++) {
    const angle = phase + i*2.4, tier = i/9;
    const reach = size*(2.12 - .77*tier**3 + .18*Math.cos(i*3));
    frond(g,crown,angle,reach,size*(.61+.24*tier),size*(tier*1.83-1.05),
      i<3 ? shade : i<8 ? leaf : lime);
  }
  for (let i=0; i<5; i++) {
    const a = i*1.257 + phase;
    const nut = oval(g,i%2?ochre:bark,crown.x+size*.201*Math.cos(a),height-size*(.17+i%2*.14),
      crown.z+size*.201*Math.sin(a),size*.144,size*.184,size*.144);
    nut.rotation.z = Math.cos(a)*.48;
  }
}
export function beachPalms() {
  const g = new THREE.Group();
  palm(g,-.48,-.71,5.14,-.69,1,.31);
  palm(g,.53,-.37,3.56,.92,.76,2.87);
  const grass = [];
  for (const [x,z] of [[-.84,-.63],[.33,-.17],[.7,-.63],[1.32,.16],[-1.32,.25]]) {
    for (let i=0; i<9; i++) {
      const a = i*2.4+x, dx = Math.sin(a), dz = Math.cos(a);
      const h = .3 + .21 * Math.cos(i*3+z);
      grass.push(x-dz*.074,0,z+dx*.074, x+dz*.074,0,z-dx*.074,
        x+dx*.41,.15+h,z+dz*.41+.13);
    }
  }
  facets(g,lime,grass);
  return g;
}

function basket(g, gathered) {
  // A reed creel with a dark interior, wicker hoops and a bent handle.
  const x = -1.27, z = -.17;
  part(g,new THREE.CylinderGeometry(.34,.225,.4,12,1,true),bark,x,.28,z);
  part(g,new THREE.CircleGeometry(.235,12),indigo,x,.12,z).rotation.x = -Math.PI/2;
  for (let j=0; j<5; j++) {
    const hoop = new THREE.TorusGeometry(.235+j*.026,.024,4,12);
    part(g,hoop,j===4?straw:ochre,x,.12+j*.09,z).rotation.x = Math.PI/2;
  }
  part(g,new THREE.TorusGeometry(.32,.025,5,10,Math.PI),ochre,x,.48,z);
  if (!gathered) for (let i=0; i<6; i++)
    oval(g,i%3===0?slate:indigo,x+.17*Math.sin(i*2.4),.46+.02*i,z+.13*Math.cos(i*2.4),.1,.087,.17).rotation.y = i;
}

function marker(g, gathered) {
  const x = -1.53, z = -.56;
  part(g,new THREE.CylinderGeometry(.045,.065,1.67,7),ochre,x,.835,z);
  for (const y of [.42,.87,1.28,1.59])
    part(g,new THREE.CylinderGeometry(.064,.068,.045,7),bark,x,y,z);
  // The split pennant comes down when the bed is resting.
  if (!gathered) {
    const p = [x,1.56,z], q = [x,1.32,z], a = [x+.36,1.61,z+.08], b = [x+.36,1.34,z+.08];
    const notch = [x+.55,1.43,z-.04];
    facets(g,coral,[...p,...q,...a, ...a,...q,...b, ...a,...b,...notch,
      ...a,...notch,x+.84,1.55,z-.09, ...notch,...b,x+.78,1.25,z-.07]);
  }
  oval(g,straw,x,1.68,z,.085,.08,.085);
}

// Radiating pleats on two halves of an open shell.
function shell(g,x,y,z,angle) {
  const origin = [x,y,z], ribs = [];
  for (const side of [-1,1]) {
    const rim = i => {
      const t = (i-4)*.21, u = Math.sin(t)*.21, v = Math.cos(t)*.26*side;
      return [x + u*Math.cos(angle) + v*Math.sin(angle), y+.058+(i%2)*.035,
        z - u*Math.sin(angle) + v*Math.cos(angle)];
    };
    for (let i=0; i<8; i++) ribs.push(...origin,...rim(i),...rim(i+1));
  }
  facets(g,straw,ribs);
  oval(g,coral,x,y+.03,z,.09,.065,.09);
}

export function shellfishBed(gathered=false) {
  const g = new THREE.Group();
  oval(g,jade,.38,.086,.04,1.34,.065,.75);
  for (let i=0; i<12; i++) {
    const a = i*Math.PI/6, x = .36+Math.cos(a)*1.12, z = .02+Math.sin(a)*.53;
    const h = .16+.105*(.5+.5*Math.cos(i*2.72));
    const rock = oval(g,slate,x,h,z,.45,h,.355);
    rock.rotation.y = a;
    if (i%6===1) {
      shell(g,x,h*1.86,z,a);
      continue;
    }
    if (gathered && i%5!==0) continue;
    for (let j=0; j<4; j++) {
      const blade = j*2.4+i;
      const mussel = oval(g,indigo,x+.19*Math.cos(blade),h*1.88,z+.15*Math.sin(blade),.085,.094,.185);
      mussel.rotation.set(-.58,blade,.11);
    }
  }
  if (!gathered) shell(g,.32,.142,.05,-.31);
  marker(g,gathered);
  basket(g,gathered);
  return g;
}

// A paired cartridge and membrane housing on the free side of the pump slab.
// The taller housing feeds the existing delivery pipe via a brass tee.
export function createDesalinationKit() {
  const g = new THREE.Group();
  g.name = 'desalination-kit';
  const x = -.535, blue = '#2c668a';
  part(g,new THREE.BoxGeometry(.4,.08,.87),blue,x,.19,.145);
  for (const [z, top] of [[-.08,1.06],[.37,1.29]]) {
    const cylinder = (color, r, low, high) =>
      part(g,new THREE.CylinderGeometry(r,r,high-low,10),color,x,(low+high)/2,z);
    cylinder(straw,.163,.23,top);
    cylinder(blue,.18,.23,.305);
    cylinder(blue,.18,top-.12,top);
    cylinder(ochre,.171,top-.17,top-.14);
    cylinder(blue,.087,top,top+.046);
    cylinder(ochre,.044,top+.046,1.43);
  }
  part(g,new THREE.CylinderGeometry(.044,.044,.53,8),ochre,x,1.39,.145).rotation.x = Math.PI/2;
  part(g,new THREE.CylinderGeometry(.043,.043,.5,8),ochre,-.26,.5,.37).rotation.z = Math.PI/2;
  // A small dial facing the operator.
  part(g,new THREE.CylinderGeometry(.105,.105,.063,10),blue,x,.925,.55).rotation.x = Math.PI/2;
  part(g,new THREE.CircleGeometry(.082,10),straw,x,.925,.583);
  part(g,new THREE.BoxGeometry(.018,.083,.011),blue,x+.016,.945,.59).rotation.z = -.67;
  return g;
}

const plank = '#b87e4c', clay = '#b74128', turquoise = '#138da2';
const up = new THREE.Vector3(0,1,0);

function board(g, color, w, h, d, x, y, z) {
  return part(g,new THREE.BoxGeometry(w,h,d),color,x,y,z);
}
function spar(g, color, from, to, r) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const mid = a.clone().lerp(b,.5);
  const pole = part(g,new THREE.CylinderGeometry(r,r,a.distanceTo(b),6),
    color,mid.x,mid.y,mid.z);
  pole.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
  return pole;
}

// A diamond net hanging from a sagging line of cork floats. The bottom
// pulls out a little toward the sea while it dries beside the approach.
function dryingNet(g) {
  const point = (i,j) => {
    const sag = Math.sin(Math.PI*i/12);
    return [1.03+.14*sag*j/4,1.84-.23*sag-j*.251,-5.28+.26*i];
  };
  const mesh = [];
  for (let i=0; i<12; i++) {
    const a = point(i,0), b = point(i+1,0);
    spar(g,bark,a,b,.019);
    if (i%2) oval(g,i%4===1?coral:straw,...a,.09,.09,.14);
    for (let j=0; j<4; j++) {
      const p = point(i,j+(i+j)%2), q = point(i+1,j+1-(i+j)%2);
      const r = [p[0],p[1]-.035,p[2]], s = [q[0],q[1]-.035,q[2]];
      mesh.push(...p,...q,...r,...r,...q,...s);
    }
  }
  facets(g,straw,mesh);
}

function pierShelter(g, stage) {
  const ridge = -1.74;
  for (const x of [-2.58,-.90]) for (const z of [-1.7,.78]) {
    board(g,jade,.14,2.13,.14,x,1.305,z);
    board(g,bark,.165,.25,.165,x,.375,z);
    spar(g,jade,[x,1.90,z],[x,2.32,z-.45*Math.sign(z)],.059);
  }
  for (const z of [-1.7,.78]) {
    board(g,jade,1.97,.15,.15,ridge,2.29,z);
    for (const side of [-1,1]) spar(g,straw,[ridge+side*1.1,2.27,z],[ridge,2.9,z],.065);
  }
  board(g,bark,.14,.13,3.08,ridge,2.9,-.46);
  if (stage<2) return;

  // Open on the aisle and water sides, with a painted half-wall upwind.
  for (let i=0; i<7; i++) {
    board(g,i===6?straw:turquoise,.075,.112,2.47,-2.59,.32+.121*i,-.46);
    board(g,i===6?straw:turquoise,1.65,.112,.075,ridge,.32+.121*i,-1.7);
  }
  board(g,plank,.65,.1,2.39,-2.29,1.14,-.46);
  for (const z of [-1.43,.5]) board(g,jade,.1,.86,.1,-2.04,.68,z);

  // Small rows of uneven red clay tiles, cream fascia, and a fish painted
  // on the blue gable. Each roof corner stays inside the reserved bay.
  const pitch = Math.atan2(.64,1.16);
  for (const side of [-1,1]) {
    for (let i=0; i<15; i++) {
      const z = -1.986+i*.218;
      const roof = board(g,(i+side)%4===0?coral:clay,1.345,.085,.223,
        ridge+side*.58,2.637+.011*Math.cos(2.31*i),z);
      roof.rotation.z = -side*pitch;
    }
    for (const z of [-2.085,1.165])
      board(g,straw,1.335,.117,.073,ridge+side*.58,2.557,z).rotation.z = -side*pitch;
  }
  spar(g,coral,[ridge,2.98,-2.1],[ridge,2.98,1.17],.087);
  for (const z of [-2.027,1.096]) {
    facets(g,jade,[ridge-1.09,2.27,z, ridge+1.09,2.27,z, ridge,2.91,z]);
    const face = z+.021*Math.sign(z);
    oval(g,straw,ridge+.06,2.483,face,.344,.149,.045);
    facets(g,straw,[ridge-.22,2.48,face, ridge-.46,2.61,face, ridge-.46,2.34,face]);
    oval(g,indigo,ridge+.21,2.50,face+.036*Math.sign(z),.037,.037,.023);
  }
}

function catchCrate(g,x,z) {
  board(g,bark,.82,.075,.65,x,.29,z);
  for (const side of [-1,1]) {
    for (let j=0; j<3; j++) {
      board(g,plank,.82,.109,.047,x,.371+.124*j,z+side*.303);
      board(g,ochre,.047,.109,.567,x+side*.383,.371+.124*j,z);
    }
  }
  for (let i=0; i<3; i++) {
    const at = z+(i-1)*.167;
    oval(g,i===1?turquoise:slate,x+.045,.57,at,.27,.086,.087);
    facets(g,slate,[x-.14,.57,at,x-.329,.59,at-.085,x-.329,.59,at+.085]);
    oval(g,straw,x+.198,.639,at,.02,.019,.019);
  }
}

export function createFishingPier(stage=2) {
  const g = new THREE.Group();
  // Piles and joists, then decking and an open shelter frame. Keep the
  // starboard side of the final four metres free for the rocking skiff.
  for (const side of [-1,1]) {
    board(g,bark,.143,.129,11.76,.72*side,.105,0);
    for (const z of [-5.28,-3.72,-2.16,-.32,1.56,3.47,5.56]) {
      const x = side*.91;
      const high = side>0 && (z===-5.28 || z===-2.16);
      const top = stage===0 ? .47 : high ? 1.96 : z>2 && side>0 ? .53 : 1.015;
      part(g,new THREE.CylinderGeometry(.084,.106,top,7),bark,x,top/2,z);
      if (stage===2) part(g,new THREE.CylinderGeometry(.095,.095,.086,7),straw,x,top-.09,z);
      if (high && stage===2) board(g,ochre,.14,.069,.068,.979,1.84,z);
    }
  }
  board(g,bark,.16,.129,4.1,-2.49,.105,-.28);
  for (const z of [-2.21,-.4,1.66])
    part(g,new THREE.CylinderGeometry(.12,.13,.246,7),bark,-2.49,.123,z);
  if (stage===0) return g;
  for (let i=0; i<36; i++) {
    const bay = i>=11 && i<=23, z = -5.775+i*.33;
    const w = (bay ? 3.695 : 1.975)+Math.sin(i*4.7)*.018;
    board(g,i%5===2?ochre:plank,w,.09,.319,bay?-.86:0,.205,z);
  }
  pierShelter(g,stage);
  if (stage===1) return g;
  dryingNet(g);
  for (const [x,z1,z2] of [[-.91,-5.28,-2.16],[-.91,1.56,5.56],[.91,-2.16,1.56]]) {
    board(g,bark,.079,.097,z2-z1,x,.908,(z1+z2)/2);
    board(g,jade,.065,.069,z2-z1,x,.619,(z1+z2)/2);
  }
  catchCrate(g,-1.44,1.388);
  const creel = new THREE.Group();
  basket(creel,true);
  creel.position.set(-1.034,.173,1.58);
  g.add(creel);
  // Buoys hung off the spare rail, and a striped life ring.
  for (let j=0; j<4; j++) {
    const z = 2.45+j*.421, y = j%2?.46:.595;
    spar(g,straw,[-.91,.95,z],[-1.11,y,z],.024);
    oval(g,j%2?coral:ochre,-1.11,y,z,.155,.223,.155);
  }
  for (let i=0; i<8; i++) {
    const ring = part(g,new THREE.TorusGeometry(.278,.07,5,4,Math.PI/4),
      i%2===0?coral:straw,1.035,.812,-.43);
    ring.rotation.order='YXZ';
    ring.rotation.y=Math.PI/2;
    ring.rotation.z=i*Math.PI/4;
  }
  // A split-tail pennant marks the landing from the water.
  spar(g,bark,[-.91,.7,5.56],[-.91,3.483,5.56],.046);
  oval(g,ochre,-.91,3.51,5.56,.091,.103,.091);
  const flag = new THREE.Group();
  flag.position.set(-.91,3.37,5.56);
  facets(flag,coral,[0,0,0, 0,-.59,0, -.63,-.47,.13, 0,0,0, -.63,-.47,.13, -.63,.1,.13,
    -.63,.1,.13, -.63,-.47,.13, -.99,-.26,.08,
    -.63,.1,.13, -.99,-.26,.08, -1.61,-.04,-.07,
    -.63,-.47,.13, -.99,-.26,.08, -1.53,-.64,-.07]);
  facets(flag,straw,[-.11,.04,.025, -.11,-.58,.025, -.27,-.55,.057,
    -.11,.04,.025, -.27,-.55,.057, -.27,.05,.057]);
  g.add(flag);
  return g;
}

// The keel sits a little below the origin. Place that origin at the waterline.
// Four bands follow the same flared sections all the way up the raised bow.
export function createFishingCanoe() {
  const g = new THREE.Group();
  g.name = 'fishing-canoe';
  const sections = [
    [-1.62,.386,.384],[-1.28,.549,.34],[-.59,.653,.312],[.15,.668,.308],
    [.78,.568,.337],[1.24,.375,.41],[1.56,.105,.528],[1.65,.012,.575],
  ];
  const plankColors = [turquoise,straw,coral,ochre];
  const strips = plankColors.map(()=>[]);
  const quad = (points,a,b,c,d) => points.push(...a,...b,...c,...a,...c,...d);
  function section(i,side) {
    const [z,w,h] = sections[i], x = w*side;
    return [[x*.59,-.117,z], [x*.926,h-.119,z], [x*.976,h-.058,z],
            [x,h,z], [x*.886,h,z]];
  }
  for (let i=1; i<sections.length; i++) {
    for (const side of [-1,1]) {
      const a = section(i-1,side), b = section(i,side);
      for (let j=0; j<strips.length; j++) quad(strips[j],a[j],b[j],b[j+1],a[j+1]);
    }
    quad(strips[0],section(i-1,-1)[0],section(i-1,1)[0],section(i,1)[0],section(i,-1)[0]);
  }
  for (const i of [0,sections.length-1]) {
    const a = section(i,-1), b = section(i,1);
    for (let j=0; j<3; j++) quad(strips[j],a[j],a[j+1],b[j+1],b[j]);
  }
  strips.forEach((points,i)=>facets(g,plankColors[i],points));

  // Ribbed floorboards, three thwarts, and a small foredeck with painter.
  for (let i=0; i<5; i++)
    board(g,i%2?bark:plank,.123,.06,2.13,(i-2)*.134,.031,-.15);
  for (const [z,width] of [[-1.01,1.105],[-.04,1.245],[.869,1.018]])
    board(g,plank,width,.064,.229,0,.246,z);
  facets(g,ochre,[-.327,.416,1.24, .327,.416,1.24, .0,.573,1.65]);
  for (let j=0; j<2; j++)
    part(g,new THREE.TorusGeometry(.11-.04*j,.017,4,12),straw,0,.475,1.338).rotation.x = 1.21;

  // The oars lie inside the gunwales while the skiff is tied up.
  for (const side of [-1,1]) {
    spar(g,ochre,[side*.385,.323,-.75],[side*.341,.314,1.05],.026);
    board(g,coral,.143,.052,.44,side*.39,.313,-.929);
    board(g,straw,.146,.055,.067,side*.39,.313,-1.03);
    spar(g,indigo,[side*.624,.285,-.14],[side*.624,.392,-.14],.021);
  }
  return g;
}

// The tide unit floats at local y=0. The rotor turns about its local Z axis.
export function createTidalBuoy() {
  const g = new THREE.Group(), yellow = '#ffbf14';
  g.name = 'tidal-buoy';
  part(g,new THREE.CylinderGeometry(.678,.463,.345,16),indigo,0,-.068,0);
  part(g,new THREE.CylinderGeometry(.648,.729,.219,16),yellow,0,.147,0);
  part(g,new THREE.CylinderGeometry(.665,.665,.057,16),straw,0,.214,0);
  part(g,new THREE.CylinderGeometry(.373,.504,.42,12),yellow,0,.46,0);
  part(g,new THREE.CylinderGeometry(.303,.373,.088,12),indigo,0,.712,0);
  for (let j=0; j<4; j++) {
    const angle = j*Math.PI/2;
    const band = board(g,straw,.105,.077,.227,Math.sin(angle)*.579,.277,Math.cos(angle)*.579);
    band.rotation.y = angle;
  }
  spar(g,yellow,[0,.719,0],[0,1.31,0],.066);
  part(g,new THREE.CylinderGeometry(.176,.146,.097,8),yellow,0,1.317,0);
  part(g,new THREE.CylinderGeometry(.106,.106,.165,8),coral,0,1.44,0);
  part(g,new THREE.CylinderGeometry(.091,.131,.068,8),yellow,0,1.556,0);
  // A mooring runs aft, clear of the submerged shroud.
  spar(g,indigo,[0,-.12,-.36],[0,-1.68,-1.15],.033);
  spar(g,slate,[0,-.13,0],[0,-.917,0],.097);
  for (const side of [-1,1])
    spar(g,slate,[side*.282,-.184,.164],[side*.415,-.504,.164],.047);
  part(g,new THREE.TorusGeometry(.586,.056,5,18),indigo,0,-.918,.164);
  const rotor = new THREE.Group();
  rotor.name = 'tidal-rotor';
  rotor.position.set(0,-.918,.164);
  for (let i=0; i<3; i++) {
    const blade = facets(rotor,jade,[
      0,0,.021, -.11,.38,.036, .061,.494,-.03,
      0,0,.021, .061,.494,-.03, .083,.213,-.063,
    ]);
    blade.rotation.z = i*Math.PI*2/3;
  }
  spar(rotor,yellow,[0,0,-.223],[0,0,.133],.119);
  g.add(rotor);
  return g;
}

// Shore end of the tidal cable. The long pitch of the roof shelters the
// switchgear, with the drum on the open deck facing the mooring.
export function createTidalStation(stage=2) {
  const g = new THREE.Group(), yellow = '#ffbf14';
  g.name = 'tidal-station';
  for (const x of [-1.78,.26,1.78]) {
    for (const z of [-1.65,0,1.65]) {
      part(g,new THREE.CylinderGeometry(.14,.19,.235,8),slate,x,.1175,z);
    }
    board(g,bark,.164,.146,3.84,x,.291,0);
  }
  if (stage===0) return g;
  for (let i=0; i<16; i++)
    board(g,i%5===2?ochre:plank,4,.099,.236,0,.409,(i-7.5)*.24);
  for (const side of [-1,1]) {
    const z = -.41+1.105*side;
    for (const x of [-1.80,.26,1.79]) {
      const top = x>1 ? 2.26 : 2.62;
      board(g,jade,.129,top-.45,.129,x,(top+.45)/2,z);
      board(g,bark,.16,.216,.16,x,.563,z);
    }
    spar(g,bark,[-2.11,2.46,z],[-.77,3.22,z],.069);
    spar(g,bark,[-.77,3.22,z],[2.085,2.146,z],.069);
    spar(g,jade,[1.79,1.756,z],[1.292,2.38,z],.067);
    board(g,bark,2.154,.135,.12,-.77,2.542,z);
  }
  board(g,bark,.097,.106,2.85,-.77,3.226,-.41);
  if (stage===1) return g;

  // Painted weatherboards, an orange door and a little ship's-light window.
  for (const side of [-1,1]) {
    const z = side>0 ? .695 : -1.515;
    for (let i=0; i<11; i++) {
      const col = i<2 ? turquoise : straw;
      board(g,col,1.97,.19,.065,-.77,.556+i*.184,z);
      board(g,col,.068,.19,2.1,-.77+1.03*side,.556+i*.184,-.41);
    }
    facets(g,turquoise,[-1.87,2.573,z, .345,2.573,z, .345,2.825,z,
      .345,2.825,z, -.77,3.255,z, -1.87,2.573,z]);
    const x = -.77+1.03*side;
    board(g,jade,.068,.233,2.225,x,2.567,-.41);
    if (side>0) board(g,turquoise,.068,.21,2.225,x,2.76,-.41);
    const center = side>0 ? -.197 : -.77, half = side>0 ? .299 : .506, y = side>0 ? 1.80 : 1.53;
    board(g,indigo,2*half,.59,.065,center,y,z+.045*side);
    for (const offset of [-half,0,half])
      board(g,jade,.056,.635,.087,center+offset,y,z+.061*side);
    board(g,jade,2*half+.135,.077,.147,center,y-.31,z+.078*side);
  }
  board(g,jade,1.08,2.075,.17,-1.166,1.493,.801);
  board(g,coral,.921,1.984,.072,-1.166,1.45,.921);
  part(g,new THREE.CylinderGeometry(.21,.21,.056,12),indigo,-1.166,1.912,.96).rotation.x=Math.PI/2;
  part(g,new THREE.TorusGeometry(.219,.033,5,14),yellow,-1.166,1.912,.974);
  oval(g,ochre,-.846,1.419,.995,.065,.068,.064);
  for (let i=0; i<2; i++)
    board(g,plank,1.21,.15,.26,-1.166,.226+i*.153,2.254-i*.26);
  for (const x of [-1.64,-.692]) board(g,bark,.114,.156,.22,x,.078,2.254);

  // Folded metal roof with standing seams above both eaves.
  for (const [end,y] of [[-2.126,2.482],[2.112,2.171]]) {
    const pitch = Math.atan((y-3.292)/(end+.77)), length = Math.hypot(end+.77,y-3.292);
    const x = (end-.77)/2, mid = (y+3.292)/2;
    board(g,turquoise,length,.084,2.852,x,mid,-.41).rotation.z = pitch;
    for (let i=0; i<=10; i++)
      board(g,i===0||i===10?straw:jade,length,.076,.042,x,mid+.046,-1.834+i*.285).rotation.z = pitch;
  }
  spar(g,yellow,[-.77,3.349,-1.86],[-.77,3.349,1.04],.079);

  // Louvered cabinet with brass terminals and a painted lightning flash.
  board(g,indigo,.987,1.406,.67,1.027,1.16,-.646);
  board(g,slate,.91,1.296,.047,1.027,1.16,-.292);
  board(g,straw,1.07,.112,.747,1.027,1.918,-.646);
  for (const y of [.66,.76,.86]) board(g,indigo,.694,.05,.054,1.027,y,-.258);
  for (const x of [.85,1.027,1.204]) oval(g,x>1.1?coral:lime,x,1.709,-.249,.045,.044,.024);
  facets(g,yellow,[1.04,1.59,-.264, 1.252,1.59,-.264, .821,1.234,-.264,
    .821,1.234,-.264, 1.252,1.59,-.264, 1.022,1.234,-.264,
    1.06,1.365,-.264, 1.23,1.365,-.264, .916,.98,-.264]);

  // A coiled sea cable on a short axle, cradled above the planks.
  for (const x of [.575,1.417]) {
    board(g,indigo,.089,.544,.244,x,.724,1.249);
    board(g,indigo,.135,.098,.816,x,.506,1.249);
    part(g,new THREE.CylinderGeometry(.421,.421,.069,14),yellow,x===.575?.667:1.325,.969,1.249)
      .rotation.z = Math.PI/2;
  }
  spar(g,slate,[.476,.969,1.249],[1.524,.969,1.249],.072);
  for (let j=0; j<7; j++) part(g,new THREE.TorusGeometry(.287,.05,5,14),
    j%2?indigo:slate,.754+.081*j,.969,1.249).rotation.y = Math.PI/2;
  spar(g,indigo,[1.245,1.05,1.005],[1.245,.58,-.33],.039);

  // The same signal yellow as the offshore buoy.
  spar(g,bark,[1.793,.439,1.722],[1.793,3.474,1.722],.047);
  oval(g,yellow,1.793,3.512,1.722,.088,.098,.088);
  facets(g,yellow,[1.793,3.383,1.722, 1.793,2.81,1.722, 1.244,3.424,1.811,
    1.244,3.424,1.811, 1.793,2.81,1.722, 1.244,2.99,1.811,
    1.244,3.424,1.811, 1.244,2.99,1.811, .524,3.243,1.617]);
  return g;
}
