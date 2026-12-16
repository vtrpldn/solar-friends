import * as THREE from 'three';
import {shapeCrown} from '../workshop/models.js';

// Heights and spreads reach the branch tips, in metres. The colours run from
// bark through shaded and sunlit leaves to the two tones of the flowers.
const species = {
  ipe_amarelo: {
    height: 5.25, spread: 1.48, fork: .48, radius: .85, depth: .71, branches: 6,
    palette: ['#704831', '#44623b', '#93a947', '#f4cc24', '#ffea78'],
  },
  ipe_rosa: {
    height: 5.85, spread: 1.8, fork: .42, radius: 1.05, depth: .78, branches: 7,
    palette: ['#744c3f', '#36594b', '#84a35a', '#cd548d', '#ffadd2'],
  },
  quaresmeira: {
    height: 4.15, spread: 1.15, fork: .32, radius: .95, depth: .93, branches: 7,
    palette: ['#634433', '#395f49', '#659754', '#9652ac', '#e1a0f6'],
  },
  catingueira: {
    height: 3.05, spread: 1.57, fork: .22, radius: .89, depth: .46, branches: 7,
    palette: ['#62412e', '#63763d', '#a2ac53', '#e8c43d', '#ffe361'],
  },
};
const highlights = new Set(Object.values(species).map(s => s.palette[4]));
const up = new THREE.Vector3(0, 1, 0);
const materials = new Map();
function part(group, geometry, color, at) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({
    color, roughness: 1, flatShading: true,
    side: highlights.has(color) ? THREE.DoubleSide : THREE.FrontSide,
  }));
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.position.copy(at);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function branch(group, color, a, b, base, tip, sides = 5) {
  const v = b.clone().sub(a);
  // Only the terminal twigs have both ends buried inside other meshes.
  const limb = part(group, new THREE.CylinderGeometry(tip, base, v.length(), sides, 1, tip < .04),
    color, a.clone().lerp(b, .5));
  limb.quaternion.setFromUnitVectors(up, v.normalize());
}

// Five folded petals rise from a common throat. The flared tips break up
// the outline of each spray even after the village meshes are batched.
function blossom() {
  const points = [];
  for (let i = 0; i < 10; i++) {
    points.push(0, 0, 0);
    for (const j of [i, i + 1]) {
      const a = j * Math.PI / 5, r = j % 2 ? .53 : 1;
      points.push(Math.cos(a) * r, j % 2 ? .72 : 1.24, -Math.sin(a) * r);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}
const flower = blossom();

export function floweringTree(kind, variant = 0) {
  const g = new THREE.Group();
  const {height, spread, fork, radius, depth, branches, palette} = species[kind];
  const [bark, shade, leaves, bloom, light] = palette;
  const dry = kind === 'catingueira', dense = kind === 'quaresmeira';
  const phase = height * 7 + variant * 2.1;
  const trunk = height * fork, girth = height * .043 + .045;
  const knee = new THREE.Vector3(dry ? .24 : -.11, trunk * .46, .08);
  const joint = new THREE.Vector3(.16 * Math.sin(phase), trunk, -.09);
  branch(g, bark, new THREE.Vector3(), new THREE.Vector3(0, .21, 0), girth * 1.39, girth);
  branch(g, bark, new THREE.Vector3(0, .16, 0), knee, girth, girth * .74);
  branch(g, bark, knee, joint, girth * .78, girth * .53);

  // One high leader and staggered side sprays. A quaresmeira tapers to
  // its top, while a catingueira keeps a broad, nearly level canopy.
  for (let i = 0; i < branches; i++) {
    const a = phase + i * 2.4;
    const tier = i / (branches - 1);
    const reach = i === 0 ? .12 : spread * (.91 + .14 * Math.sin(a * 3)) * (dense ? .5 + tier * .65 : 1);
    const drop = i === 0 ? 0 : (dry ? .09 : dense ? .38 : .27) * (.4 + tier * .6) + .04 * Math.cos(a);
    const tip = new THREE.Vector3(Math.cos(a) * reach, height * (1 - drop), Math.sin(a) * reach);
    const elbow = joint.clone().lerp(tip, .52);
    elbow.x += Math.sin(a + 1) * .27;
    elbow.z += Math.cos(a) * .23;
    elbow.y -= dry ? .25 : .1;
    branch(g, bark, joint, elbow, girth * .47, .062, 4);
    branch(g, bark, elbow, tip, .068, .026, 4);

    // Variants progress from a full flush to a leafy tree with just a
    // handful of late blossoms. Preserve the leaves beneath each cluster.
    const flowering = i % 3 >= variant;
    const r = radius * (.93 + .16 * Math.cos(phase + i * 1.8));
    function lobe(at, width, color, turn) {
      const m = part(g, new THREE.IcosahedronGeometry(1, 0), color, at);
      m.scale.set(width, width * depth, width * .84);
      m.rotation.y = turn;
      shapeCrown(m, turn);
    }
    lobe(tip, r, flowering && !dry && !dense ? bloom : shade, a);
    for (let j = 0; j < 3; j++) {
      const t = a + j * 2.09, size = r * (.56 + .11 * Math.sin(t));
      const at = tip.clone().add(new THREE.Vector3(Math.cos(t) * r * .58,
        r * depth * (.39 + .2 * Math.sin(a - j)), Math.sin(t) * r * .58));
      const flowers = flowering && (!dry || !j) && (!dense || j !== 2);
      lobe(at, size, flowers ? (j === 1 && !variant ? light : bloom) : leaves, t);
      if (flowers) {
        const bud = part(g, flower.clone(), light, at);
        bud.position.y += size * depth * .52;
        bud.scale.setScalar(size * (dry ? .55 : .66));
        bud.rotation.set(Math.sin(t) * .5, t, -Math.cos(t) * .5);
      }
    }
  }
  return g;
}
