import * as THREE from "three";
const fabrics = new Map();
function material(color) {
  if (!fabrics.has(color))
    fabrics.set(
      color,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 1,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
    );
  const surface = fabrics.get(color);
  // Match both rolls of canvas to their tent and menu swatch in the village.
  if (color === "#648b80" || color === "#c8a069") surface.userData.preserveColor = true;
  return surface;
}
export function panel(group, points, color) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points.flat(), 3),
  );
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
export function rod(group, from, to, width, color) {
  const a = new THREE.Vector3(...from),
    b = new THREE.Vector3(...to),
    delta = b.clone().sub(a);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(width, width, delta.length(), 5),
    material(color),
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    delta.normalize(),
  );
  mesh.castShadow = true;
  group.add(mesh);
}
const tentPeak=variant=>variant?1.64:1.88;

// The inner canvas rolls down behind the bound doorway at bedtime.
export function tentScreen(variant){
  const screen=new THREE.Group();
  const drop=tentPeak(variant)-.125;
  panel(screen,[[0,0,0],[-.6,-drop,0],[.6,-drop,0]],variant?'#a57042':'#416859');
  rod(screen,[0,0,.012],[0,-drop,.012],.014,'#e9cf9c');
  return screen;
}
export function createTent(variant = 0) {
  const g = new THREE.Group(),
    cloth = variant ? "#c8a069" : "#648b80",
    edge = variant ? "#e3c694" : "#a0b3a0";
  const width=variant ? .98:1.23, eave=variant ? .54:.88, peak=tentPeak(variant);
  const trim=variant?'#915038':'#345952', rope='#efd6a1';
  const quad=(a,b,c,d,color)=>panel(g,[a,b,c,a,c,d],color);
  block(g,width*2,.09,2.56,trim,0,.065,0);
  for(const side of [-1,1]){
    const x=side*width, lip=x+side*.11;
    // The fly sags slightly between the ridge and the bound hem.
    const section=z=>[[0,peak,z],[lip*.56,eave+(peak-eave)*.38,z],[lip,eave,z]];
    const back=section(-1.4),front=section(1.45);
    for(let i=0;i<2;i++){
      quad(back[i],front[i],front[i+1],back[i+1],cloth);
      for(const z of [-1.4,0,1.45]){
        const row=section(z);
        rod(g,row[i],row[i+1],.018,edge);
      }
    }
    rod(g,back[2],front[2],.032,trim);
    block(g,.04,eave,2.52,cloth,x,eave/2+.08,0);
    block(g,.05,.14,2.54,trim,x,.16,0);
    // A shaded mesh vent with a little rolled cover.
    block(g,.05,.24,.74,'#283f3c',x+side*.014,eave*.66,-.24);
    rod(g,[x+side*.05,eave*.66+.14,-.66],[x+side*.05,eave*.66+.14,.18],.047,edge);
    for(const z of [-1.25,1.25]){
      const peg=[side*(width+.32),.09,z*1.23];
      rod(g,[x,.04,z],[x,eave+.07,z],.03,trim);
      rod(g,[lip,eave,z],peg,.011,rope);
      rod(g,peg,[peg[0]+side*.05,.015,peg[2]],.035,'#76513a');
      const top=[0,peak-.025,z],corner=[x,eave+.045,z],base=[x,.1,z];
      if(z<0)quad(top,corner,base,[0,.1,z],cloth);
      else {
        const tie=[side*.58,.1,z];
        quad(top,corner,base,tie,cloth);
        rod(g,top,tie,.058,edge);
        rod(g,[side*.42,.54,z],[side*.46,.43,z],.066,trim);
      }
    }
  }
  // A short ridge overhang keeps the entrance clear of centre poles.
  rod(g,[0,peak,-1.43],[0,peak,1.5],.035,trim);
  block(g,1.06,.045,.48,'#ad7950',0,.045,1.47);
  for(const z of [1.34,1.58])block(g,1.06,.012,.045,rope,0,.07,z);
  const beds=variant?2:3;
  for(let i=0;i<beds;i++){
    const x=(i-(beds-1)/2)*(variant ? .88:.77);
    block(g,.68,.09,1.94,rope,x,.16,-.18);
    block(g,.67,.09,1.38,['#ab5845','#527783','#d8a04f'][i],x,.24,.08);
    block(g,.66,.018,.092,rope,x,.291,.53);
    block(g,.49,.14,.32,'#f2e3c5',x,.26,-.92);
  }
  g.userData.screenHeight=peak-.025;
  return g;
}
function block(group, w, h, d, color, x, y, z, yaw = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color));
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function drum(group, radius, height, color, x, y, z, lying = false) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 8),
    material(color),
  );
  mesh.position.set(x, y, z);
  if (lying) mesh.rotation.z = Math.PI / 2;
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
function foldingChair(group, x, z, yaw) {
  const chair = new THREE.Group();
  block(chair, 0.5, 0.04, 0.46, "#b5563c", 0, 0.42, 0);
  block(chair, 0.5, 0.42, 0.04, "#b5563c", 0, 0.74, -0.24).rotation.x = -0.18;
  for (const side of [-0.24, 0.24]) {
    rod(chair, [side, 0, -0.26], [side, 0.44, 0.22], 0.016, "#8d8f8a");
    rod(chair, [side, 0, 0.24], [side, 0.95, -0.28], 0.016, "#8d8f8a");
  }
  chair.position.set(x, 0, z);
  chair.rotation.y = yaw;
  group.add(chair);
}
// Everything the friends bring besides the tents, in camp-local metres. The
// tents stand at (0, -3) and (3, -3) with their doors towards +z.
const GEAR = {
  latrine(g){
    const bamboo='#ad794a', green='#547661';
    block(g,1.38,.12,1.38,bamboo,0,.07,0);
    for(const x of [-.64,.64]){
      for(const z of [-.64,.64])rod(g,[x,0,z],[x,2.15+z*.12,z],.052,bamboo);
      block(g,.045,1.83,1.28,green,x,1.08,0);
      for(const y of [.29,1.89])rod(g,[x,y,-.67],[x,y,.67],.039,bamboo);
    }
    block(g,1.28,1.82,.04,green,0,1.08,-.64);
    block(g,1.56,.085,1.56,'#bd854b',0,2.15,0).rotation.x=-.12;
    for(const z of [-.77,.77])rod(g,[-.78,2.15+z*.12,z],[.78,2.15+z*.12,z],.052,'#835036');
    drum(g,.062,2.35,'#415354',.48,1.19,-.45);
    drum(g,.115,.07,'#344546',.48,2.39,-.45);
    drum(g,.24,.39,'#eee5cc',0,.325,-.23);
    drum(g,.26,.055,bamboo,0,.54,-.23);
    rod(g,[-.7,2,.66],[.7,2,.66],.029,bamboo);
    block(g,.94,.065,.24,bamboo,0,.039,.795);
  },
  bedrolls(g) {
    drum(g, 0.16, 0.7, "#7f9aa3", 1.5, 0.17, -1.75, true);
    drum(g, 0.16, 0.7, "#c58e4e", 1.5, 0.17, -2.12, true);
    block(g, 0.42, 0.5, 0.3, "#5d7353", 1.45, 0.25, -2.6, 0.3);
    block(g, 0.38, 0.44, 0.28, "#9a5a44", 1.62, 0.22, -3.0, -0.2);
  },
  cooler(g) {
    block(g, 0.78, 0.42, 0.46, "#3f7f9a", 5.9, 0.21, -1.8, 0.12);
    block(g, 0.82, 0.08, 0.5, "#e9e6d8", 5.9, 0.46, -1.8, 0.12);
  },
  water(g) {
    for (const [x, z] of [[5.55, -2.85], [6.05, -2.95], [5.8, -3.35]]) {
      drum(g, 0.17, 0.42, "#8fc3d6", x, 0.21, z);
      drum(g, 0.06, 0.08, "#2f5f86", x, 0.46, z);
    }
  },
  kitchen(g) {
    block(g, 0.9, 0.5, 0.55, "#b08a55", 5.85, 0.25, -4.6);
    block(g, 0.94, 0.04, 0.6, "#8c6a3e", 5.85, 0.52, -4.6);
    block(g, 0.34, 0.09, 0.3, "#55595a", 5.65, 0.59, -4.6);
    drum(g, 0.13, 0.14, "#c9cbc6", 5.65, 0.7, -4.6);
    block(g, 0.26, 0.2, 0.22, "#d8c9a0", 6.12, 0.64, -4.55, 0.4);
    block(g, 0.5, 0.3, 0.36, "#9b7a4a", 5.75, 0.15, -5.45, -0.25);
  },
  chairs(g) {
    foldingChair(g, -2.2, -2.0, 0.9);
    foldingChair(g, -2.35, -3.3, 1.5);
  },
  line(g) {
    rod(g, [-1.6, 0, -6.3], [-1.6, 1.75, -6.3], 0.035, "#846343");
    rod(g, [4.6, 0, -6.3], [4.6, 1.75, -6.3], 0.035, "#846343");
    rod(g, [-1.6, 1.7, -6.3], [4.6, 1.7, -6.3], 0.008, "#d8d0b8");
    for (const [x, w, h, color] of [[-0.4, 0.55, 0.6, "#e6dcc0"], [0.7, 0.4, 0.45, "#a9584a"], [1.8, 0.6, 0.7, "#6f93a8"], [3.3, 0.45, 0.5, "#e2b85a"]])
      block(g, w, h, 0.02, color, x, 1.7 - h / 2, -6.3);
    rod(g, [-2.5, 0, -5.0], [-2.5, 1.3, -5.0], 0.03, "#846343");
    rod(g, [-2.5, 1.28, -5.0], [-2.25, 1.28, -5.0], 0.012, "#846343");
    drum(g, 0.08, 0.2, "#f0d27a", -2.25, 1.14, -5.0);
    drum(g, 0.09, 0.04, "#55595a", -2.25, 1.26, -5.0);
  },
};
export const CAMP_TENT_SPOTS = { "tent-a": [0, -3], "tent-b": [3, -3] };
// Batch separately so the folds can slide along the rail.
export function latrineCurtain(){
  const group=new THREE.Group();
  for(let i=0;i<12;i++){
    const x=i*.105, z=i%2 ? .036:0, next=.036-z;
    for(const [bottom,top,color] of [[.17,.31,'#916047'],[.31,1.98,'#ded09a']]){
      const a=[x,bottom,z],b=[x+.105,bottom,next],c=[x+.105,top,next],d=[x,top,z];
      panel(group,[a,b,c,a,c,d],color);
    }
  }
  return group;
}
export function createCampGear(id) {
  const g = new THREE.Group();
  GEAR[id]?.(g);
  return g;
}
// One armful of a load: what waits by the cars and what a friend carries.
export function createCampBundle(id) {
  const g = new THREE.Group();
  if (id === "tent-a" || id === "tent-b") {
    drum(g, 0.17, 0.85, id === "tent-a" ? "#648b80" : "#c8a069", 0, 0, 0, true);
    drum(g, 0.03, 0.9, "#c3ac83", 0, 0.19, 0, true);
  } else if (id === "bedrolls") {
    drum(g, 0.15, 0.7, "#7f9aa3", 0, 0, 0, true);
    drum(g, 0.15, 0.7, "#c58e4e", 0, 0.27, 0, true);
  } else if (id === "cooler") {
    block(g, 0.7, 0.38, 0.42, "#3f7f9a", 0, 0, 0);
    block(g, 0.74, 0.07, 0.46, "#e9e6d8", 0, 0.22, 0);
  } else if (id === "water") {
    for (const x of [-0.2, 0.2]) drum(g, 0.16, 0.4, "#8fc3d6", x, 0, 0);
  } else if (id === "kitchen") block(g, 0.7, 0.42, 0.45, "#b08a55", 0, 0, 0);
  else if (id === "chairs") {
    block(g, 0.5, 0.85, 0.07, "#b5563c", 0, 0.1, -0.05);
    block(g, 0.5, 0.85, 0.07, "#a34c35", 0, 0.1, 0.05);
  } else {
    block(g, 0.5, 0.3, 0.35, "#9b7a4a", 0, 0, 0);
    drum(g, 0.08, 0.2, "#f0d27a", 0, 0.25, 0);
  }
  return g;
}
// Pegs and cord around the ground the tents will stand on, while it is being set up.
export function createCampMarker() {
  const g = new THREE.Group(),
    corners = [[-2.9, -6.9], [6.9, -6.9], [6.9, -1.1], [-2.9, -1.1]];
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 4];
    rod(g, [x, 0, z], [x, 0.5, z], 0.035, "#846343");
    rod(g, [x, 0.42, z], [nx, 0.42, nz], 0.012, "#efe6c8");
  });
  return g;
}
