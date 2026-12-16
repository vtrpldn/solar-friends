import * as THREE from 'three';
import {box, cylinder} from '../workshop/models.js';

// Local pen coordinates. A goat faces +X, a hen +Z. The run joins the
// two troughs, clear of the gate, hatch ramp and corners of the shelter.
const goatRun = {yaw: .37, middle: .7, spacing: 2.3, distance: 2.55, reach: .87};
const henRun = {yaw: .12, middle: 1.64, spacing: .8, distance: 1.85, reach: .34};
const hay = new THREE.MeshStandardMaterial({color:'#e4b74d', roughness:1, flatShading:true});
const water = new THREE.MeshStandardMaterial({color:'#53b4c7', roughness:.8});
const leaves = new THREE.MeshStandardMaterial({vertexColors:true, roughness:1, side:THREE.DoubleSide});

function station(g, contents, goat, sign) {
  const run = goat ? goatRun : henRun;
  const trough = new THREE.Group();
  trough.name = sign > 0 ? 'feed-station' : 'water-station';
  trough.rotation.y = run.yaw - (goat ? Math.PI/2 : 0);
  const end = sign*(run.distance + run.reach);
  trough.position.set(goat ? end : run.middle, 0, goat ? run.middle : end);
  trough.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, run.yaw);
  g.add(trough);
  const length = goat ? 3.16 : 2.29, width = goat ? .57 : .29;
  const base = goat ? .09 : .04, depth = goat ? .21 : .085, rim = goat ? .05 : .025;
  const frame = goat ? 'timberLight' : sign > 0 ? 'tile' : 'teal';
  box(trough, length, rim, width, 'timber', 0, base-rim/2);
  for (const side of [-1,1]) {
    box(trough, length, depth, rim, frame, 0, base+depth/2, side*(width-rim)/2);
    box(trough, rim, depth, width-2*rim, frame, side*(length-rim)/2, base+depth/2);
    box(trough, rim*3, base-rim, width+.08, 'timber', side*length*.4, (base-rim)/2);
  }
  if (!goat) {
    // A ceramic hopper behind each low tray, out of reach of the walking birds.
    cylinder(trough, .17, .21, .38, sign>0 ? 'teal' : 'stone', 0, .19, sign*.33, 9);
    cylinder(trough, .09, .22, .1, frame, 0, .43, sign*.33, 9);
  }

  // Anchor the bottom of each fill to the tray. Only its height changes.
  const fill = new THREE.Mesh(new THREE.BoxGeometry(length-2*rim, depth*.94, width-2*rim)
    .translate(0,depth*.47,0), sign > 0 ? hay : water);
  fill.name = sign > 0 ? 'fodder' : 'drinking-water';
  fill.position.copy(trough.position);
  fill.position.y = base;
  fill.rotation.copy(trough.rotation);
  fill.receiveShadow = true;
  contents.add(fill);
  return fill;
}

// All tufts share one draw. Heights track forage remaining, from a closely
// cropped sward to green tussocks; the roots never move as the pasture grows.
function pasture(contents) {
  const positions = [], colors = [];
  const roots = new THREE.Color('#557431');
  const tips = ['#93b754','#b7ca6e','#77ab49'].map(c=>new THREE.Color(c));
  const angle = .5*(Math.sqrt(5)-1)*Math.PI*2;
  const patches = [[-1,-.5,1.22],[1.4,-1.1,1.26],[-1.3,2.25,1.16],[1.35,1.45,1.32],[.4,-2.72,.88],[3.2,2.86,.95]];
  // Interleave the patches so reducing the draw range thins all of them.
  for (let i=0; i<23; i++) {
    for (const [cx,cz,size] of patches) {
      const a = angle*i + cx, radius = Math.sqrt(i/23)*size;
      const x = cx + Math.cos(a)*radius, z = cz + Math.sin(a)*radius*.74;
      for (let j=0; j<5; j++) {
        const u = Math.cos(a+angle*j), v = Math.sin(a+angle*j);
        const height = .14+.16*((i*7+j*3)%11)/10;
        positions.push(x+v*.055, .003, z-u*.055, x-v*.055, .003, z+u*.055,
          x+u*.15, height, z+v*.15);
        roots.toArray(colors,colors.length);
        roots.toArray(colors,colors.length);
        tips[(i+j)%3].toArray(colors,colors.length);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  shape.computeVertexNormals();
  const grass = new THREE.Mesh(shape,leaves);
  grass.name = 'pasture-grass';
  grass.receiveShadow = true;
  contents.add(grass);
  return grass;
}

export function stockPen(g, animals, goat) {
  const run = goat ? goatRun : henRun;
  const contents = new THREE.Group();
  g.add(contents);
  const feed = station(g, contents, goat, 1);
  const drink = station(g, contents, goat, -1);
  const grass = goat && pasture(contents);
  contents.penRig = {feed, drink, grass, run};
  if (!animals.length) feed.visible = drink.visible = false;
  animals.forEach((animal,i) => {
    const side = run.middle + run.spacing*(i - (animals.length-1)/2);
    const along = i%2 ? .68 : -.61;
    animal.rotation.y = run.yaw;
    animal.position.set(goat ? along : side, 0, goat ? side : along).applyQuaternion(animal.quaternion);
    animal.animalRig.lane = side;
    g.add(animal);
  });
}
