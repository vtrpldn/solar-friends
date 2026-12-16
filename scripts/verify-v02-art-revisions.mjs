import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as THREE from "three";
import {
  ASSETS,
  createAsset,
  compactModel,
} from "../web/v02/library/catalog.js";
import { installRoofSolar } from "../web/v02/library/roof-forms.js";
import { FUNCTIONAL_LAYOUTS } from "../web/v02/library/functional-layouts.js";
import { configureMapSun } from "../web/v02/land/lighting.js";
const homeShapes = new Map();
for (const a of ASSETS.filter((a) => a.category === "Homes")) {
  const [width, depth] = a.footprint;
  const g = createAsset(a.id);
  g.updateMatrixWorld(true);
  assert(g.userData.exteriorOnly, `${a.id}: houses must be exterior-only`);
  const layout=FUNCTIONAL_LAYOUTS[a.id], [w,d]=layout.shell, offset=g.children[0].position;
  // Check a 90 cm walkway from the handle through the porch in front of each door.
  const door = g.getObjectByName("entrance-door");
  assert(door, `${a.id}: missing entrance`);
  const {x,z} = door.getWorldPosition(new THREE.Vector3());
  const approach = new THREE.Box3(
    new THREE.Vector3(x - .45, .17, z + .13),
    new THREE.Vector3(x + .45, 2.15, z + 2.5),
  );
  const pieces = [];
  g.traverse(o=>{
    if(!o.isMesh)return;
    const b=new THREE.Box3().setFromObject(o,true);
    assert(!approach.intersectsBox(b), `${a.id}: blocked approach to front door`);
    b.translate(offset.clone().negate());
    const interior=b.min.y>.17&&b.max.y<2.8&&b.min.x>-w/2+.25&&b.max.x<w/2-.25&&b.min.z>-d/2+.25&&b.max.z<d/2-.25;
    assert(!interior,`${a.id}: unexpected interior mesh`);
    if(o.name==='roof-tile')assert(!o.castShadow,`${a.id}: small tile shadows alias on walls`);
  });
  g.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.getAttribute("position");
    const positions = new Int32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3()
        .fromBufferAttribute(p, i)
        .applyMatrix4(o.matrixWorld);
      if (v.y < 0.12)
        assert(
          Math.abs(v.x) <= width + 0.01 && Math.abs(v.z) <= depth + 0.01,
          `${a.id}: foundation outside declared footprint`,
        );
      v.multiplyScalar(1000).round().toArray(positions, i * 3);
    }
    pieces.push(createHash("sha256").update(positions).digest("hex"));
  });
  // All four corners must clear the same pitch, even on offset/twin roofs.
  const panel = installRoofSolar(g), pitches = [];
  g.traverse(o=>{ if(o.roofMount)pitches.push(o); });
  assert(panel, a.id);
  g.updateMatrixWorld(true);
  const down = new THREE.Vector3(0,-1,0).transformDirection(panel.matrixWorld);
  for(const dx of [-.98,.98])for(const dz of [-.56,.56]){
    const start = panel.localToWorld(new THREE.Vector3(dx,0,dz));
    const [hit] = new THREE.Raycaster(start,down).intersectObjects(pitches,false);
    assert(hit && Math.abs(hit.distance-.20)<.001, a.id+" panel misses the roof");
  }
  // Compare finished models in millimetres, independent of paint and mesh order.
  const shape = pieces.sort().join("");
  assert(!homeShapes.has(shape), `${a.id}: same geometry as ${homeShapes.get(shape)}`);
  homeShapes.set(shape, a.id);
}
assert.deepEqual(ASSETS.find((a) => a.id === "solar_farm").footprint, [4, 4]);
assert.deepEqual(ASSETS.find((a) => a.id === "compost").footprint, [3, 2]);
for (const [asset, name, count] of [
  ["solar_farm", "solar-panel", 6],
  ["compost", "compost-bin", 3],
]) {
  let actual = 0;
  createAsset(asset).traverse((o) => {
    if (o.name === name) actual++;
  });
  assert.equal(actual, count);
}
// Material batching must not re-enable decorative shadows or lose receivers.
const source=new THREE.Group(),material=new THREE.MeshStandardMaterial();
for(const [cast,receive] of [[true,true],[false,true],[true,false]]){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);
  mesh.castShadow=cast;mesh.receiveShadow=receive;source.add(mesh);
}
const batched=compactModel(source);
assert.deepEqual(batched.children.map(m=>[m.castShadow,m.receiveShadow]),[[true,true],[false,true],[true,false]]);
const glass = compactModel(createAsset("greenhouse"));
const panes = glass.children.filter((o) => o.material?.transparent);
assert(panes.length >= 8);
for (const p of panes) {
  assert(!p.castShadow);
  assert(p.material.opacity >= 0.15 && p.material.opacity <= 0.4);
}
const sun = new THREE.DirectionalLight();
configureMapSun(sun);
sun.updateMatrixWorld();
sun.target.updateMatrixWorld();
sun.shadow.updateMatrices(sun);
for (const x of [-96, 0, 96])
  for (const z of [-96, 0, 96])
    for (const y of [0, 9]) {
      const v = new THREE.Vector3(x, y, z).project(sun.shadow.camera);
      assert(
        Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1,
        `Shadow coverage missing at ${x},${y},${z}`,
      );
    }
console.log(
  "PASS: distinct home geometry, clear entrances, all house sizes, foundation bounds, six-panel 4x4 solar site, three-bin 3x2 compost site, sorted non-opaque glass shadows, whole-map shadow coverage through 9m height.",
);
