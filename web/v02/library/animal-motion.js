import * as THREE from "three";
// Rigs keep the approved model geometry; only articulated groups move.
function pivot(root, parts, x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  root.add(p);
  root.updateMatrixWorld(true);
  for (const part of parts) p.attach(part);
  return p;
}
export function rigAnimal(root, kind) {
  const parts = [...root.children];
  const head = parts.filter((p) =>
    kind === "goat" ? p.position.y > 0.78 : p.position.y > 0.45,
  );
  const legs = parts.filter((p) =>
    kind === "goat"
      ? p.position.y < 0.66 && Math.abs(p.position.x) > 0.2
      : p.position.y < 0.2,
  );
  const tail = parts.filter((p) =>
    kind === "goat" ? p.position.x < -0.5 : p.position.z < -0.15,
  );
  const headJoint = pivot(
    root,
    head,
    kind === "goat" ? 0.28 : 0,
    kind === "goat" ? 0.52 : 0.36,
    kind === "goat" ? 0 : 0.12,
  );
  const joints = [];
  for (const x of kind === "goat" ? [-0.33, 0.31] : [-0.09, 0.09])
    for (const z of kind === "goat" ? [-0.18, 0.18] : [0]) {
      const selected = legs.filter(
        (p) =>
          Math.abs(p.position.x - x) < 0.08 &&
          Math.abs(p.position.z - z) < 0.08,
      );
      joints.push(pivot(root, selected, x, kind === "goat" ? 0.6 : 0.19, z));
    }
  const tailJoint = pivot(
    root,
    tail,
    kind === "goat" ? -0.5 : 0,
    kind === "goat" ? 0.76 : 0.39,
    kind === "goat" ? 0 : -0.15,
  );
  root.animalRig = { kind, head: headJoint, legs: joints, tail: tailJoint };
  return root;
}
export function collectAnimals(root) {
  const actors = [];
  root.traverse((o) => {
    if (o.animalRig)
      actors.push({
        root: o,
        rig: o.animalRig,
        x: o.position.x,
        y: o.position.y,
        z: o.position.z,
        yaw: o.rotation.y,
      });
  });
  return actors;
}
export function animateAnimals(actors, time) {
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i],
      r = a.rig,
      t = time + i * 5.37,
      goat = r.kind === "goat";
    // Walk a few steps, graze, then turn before walking back. Keep the
    // path local to the pen so a rotated building carries its animals too.
    const cycle = t / (goat ? 9.5 : 6.5);
    const pass = Math.floor(cycle), phase = cycle - pass;
    const walk = Math.min(1, phase / 0.24);
    const turn = Math.max(0, (phase - 0.72) / 0.28);
    const heading = a.yaw + i * 2.4;
    const travel = (pass % 2 ? 0.22 : -0.22) * Math.cos(Math.PI * walk);
    const moving = Math.sin(Math.PI * (walk + turn)) ** 2;
    const pivot = (1 - Math.cos(Math.PI * turn)) / 2;
    a.root.position.set(
      a.x + (goat ? Math.cos(heading) : Math.sin(heading)) * travel,
      a.y - (goat ? 0 : 0.02),
      a.z + (goat ? -Math.sin(heading) : Math.cos(heading)) * travel,
    );
    a.root.rotation.y = heading + (i % 2 ? -1 : 1) * Math.PI * (pass + pivot);
    const peck =
      Math.pow((Math.sin(t * (goat ? 1.1 : 3.1)) + 1) / 2, 4) * (1 - moving);
    // The goat pivots from the base of its neck. A hen tucks its neck
    // as it pecks so the beak can reach the soil without losing the body.
    if (!goat) r.head.position.y = 0.36 - peck * 0.11;
    r.head.rotation.set(
      goat ? 0 : peck * 1.36,
      Math.sin(t * 0.6) * 0.12,
      goat ? -peck * 1.45 : 0,
    );
    r.tail.rotation.x = Math.sin(t * 3.3) * 0.12;
    const step = t * (goat ? 5 : 9);
    const swing = Math.sin(step) * moving * (goat ? 0.13 : -0.3);
    const lift = Math.cos(step) * moving * (goat ? 0.05 : 0.025);
    // Pivoting a flat hoof changes its reach. Keep the supporting foot
    // planted at the lowest corner while its opposite foot swings forward.
    const support = (goat ? 0 : 0.02) + (goat ? 0.6 : 0.17) * Math.cos(swing)
      + (goat ? 0.05 : 0.0125) * Math.abs(Math.sin(swing));
    for (let j = 0; j < r.legs.length; j++) {
      const leg = r.legs[j], side = j === 1 || j === 2 ? -1 : 1;
      leg.rotation[goat ? "z" : "x"] = swing * side;
      leg.position.y = support + Math.max(0, lift * side);
    }
  }
}
