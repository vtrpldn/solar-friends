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
