import { createEntrancePortal, createUtilityPole } from "../library/entrance.js";
import { MAP_HALF } from "./map-size.js";
import * as THREE from "three";
import { roadCenter, PARK_Z } from "./road-layout.js";
import { elevationAt } from "./elevation.js";
import { drapeRoadGeometry } from "./road-surface.js";
export function createAccessRoad(seed = 0, pads = []) {
  const height = (x, z) => elevationAt(x, z, seed, pads);
  const root = new THREE.Group();
  const materials = new Map();
  const mat = (color) => {
    if (!materials.has(color))
      materials.set(
        color,
        new THREE.MeshStandardMaterial({
          color,
          roughness: 1,
          flatShading: true,
        }),
      );
    return materials.get(color);
  };
  function strip(left, right, y, color, edgeY = y, track = false) {
    const vertices = [];
    function row(z) {
      const width = 1 + Math.max(0, z - PARK_Z + 4) * .045;
      const center = roadCenter(z);
      let a = center + left * width, b = center + right * width;
      if (track) {
        // Both wheels wander together. Each rut thins independently where
        // the ground firms up and fades into the parking clearing.
        const drift = .13 * Math.sin(z * .61 + Math.sign(left)) + .04 * Math.sin(z * 1.4);
        const mid = (a + b) / 2 + drift;
        const wear = .72 + .23 * Math.sin(z * .82 + left) + .18 * Math.cos(z * 2.2 - left);
        const half = (b - a) * .5 * wear * Math.min(1, (PARK_Z + 4 - z) / 6);
        a = mid - half;
        b = mid + half;
      }
      return [[a,y,z],[b,edgeY,z]];
    }
    let [a,b] = row(-MAP_HALF);
    for (let z = -MAP_HALF + 1; z <= PARK_Z + 4; z++) {
      const [c,d] = row(z);
      vertices.push(...a,...c,...d, ...a,...d,...b);
      a = c;
      b = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(drapeRoadGeometry(geo, new THREE.Vector3(), 0, seed, pads), mat(color));
    geo.dispose();
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  strip(-5, 5, 0.021, "#99945b");
  strip(-4.45, 4.45, 0.03, "#926742");
  strip(-4.12, 4.12, 0.035, "#c39765");
  for (const x of [-2.95, -1.25, 1.25, 2.95])
    strip(x - .22, x + .22, .04, "#ac8056", .04, true);
  const clearing = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    mat("#c5a77a"),
  );
  clearing.rotation.x = -Math.PI / 2;
  clearing.scale.set(5.5, 3, 1);
  clearing.position.set(1.1, 0.036, PARK_Z + 3);
  clearing.updateMatrix();
  clearing.geometry.applyMatrix4(clearing.matrix);
  const flatClearing = clearing.geometry;
  clearing.geometry = drapeRoadGeometry(flatClearing, new THREE.Vector3(), 0, seed, pads);
  flatClearing.dispose();
  clearing.position.set(0, 0, 0);
  clearing.rotation.set(0, 0, 0);
  clearing.scale.set(1, 1, 1);
  clearing.receiveShadow = true;
  root.add(clearing);
  for (let i = 0; i < 46; i++) {
    const z = -MAP_HALF + i * ((PARK_Z + 3 + MAP_HALF) / 46),
      side = i % 2 ? 1 : -1;
    const rock = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.07 + (i % 3) * 0.035, 0),
      mat(i % 3 ? "#bbb397" : "#a69a7d"),
    );
    rock.position.set(roadCenter(z) + side * (4.5 + (i % 3) * 0.12), 0.07, z);
    rock.position.y += height(rock.position.x, z);
    rock.scale.y = 0.5;
    root.add(rock);
  }
  // Raised banks of displaced earth taper back into the grass.
  strip(-4.9, -4.4, .023, "#af8b56", .125);
  strip(-4.4, -4.12, .125, "#88623d", .035);
  strip(4.12, 4.4, .035, "#88623d", .125);
  strip(4.4, 4.9, .125, "#af8b56", .023);
  // An open entrance: posts and short fence wings leave both lanes unobstructed.
  for (const side of [-1, 1]) {
    const x = roadCenter(-MAP_HALF + 5) + side * 5.1;
    for (const dx of [0, side * 2.5]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.19, 1.4, 0.19),
        mat("#876749"),
      );
      post.position.set(x + dx, 0.7, -MAP_HALF + 5);
      post.position.y += height(post.position.x, post.position.z);
      post.castShadow = true;
      root.add(post);
    }
    for (const y of [0.5, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.12, 0.1),
        mat("#b19a6a"),
      );
      rail.position.set(x + side * 1.25, y, -MAP_HALF + 5);
      const leftHeight = height(x, -MAP_HALF + 5);
      const rightHeight = height(x + side * 2.5, -MAP_HALF + 5);
      rail.position.y += (leftHeight + rightHeight) / 2;
      rail.rotation.z = Math.atan2((rightHeight - leftHeight) * side, 2.5);
      rail.scale.x = Math.hypot(2.5, rightHeight - leftHeight) / 2.5;
      rail.castShadow = true;
      root.add(rail);
    }
  }
  const entranceZ = -MAP_HALF + 5;
  const entranceX = roadCenter(entranceZ);
  const portal = createEntrancePortal();
  portal.position.set(entranceX,height(entranceX,entranceZ),entranceZ);
  root.add(portal);
  const pole = createUtilityPole();
  pole.position.set(roadCenter(entranceZ+3)+6.8,0,entranceZ+3);
  pole.position.y = height(pole.position.x, pole.position.z);
  root.add(pole);
  // External supply cables end at the map boundary, visibly connecting to town.
  for (const offset of [-.75,0,.75]) {
    const a = new THREE.Vector3(pole.position.x+offset,pole.position.y+6.55,pole.position.z);
    const b = new THREE.Vector3(roadCenter(-MAP_HALF)+6.8+offset,height(roadCenter(-MAP_HALF)+6.8,-MAP_HALF)+6.55,-MAP_HALF);
    const mid = a.clone().lerp(b,.5); mid.y-=.4;
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,mid,b),8,.018,4,false),mat("#334f4e"));
    root.add(wire);
  }
  return root;
}
