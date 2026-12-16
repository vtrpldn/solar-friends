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
    if (o.penRig) actors.pen = o.penRig;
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
// Smoothly fill a trough when a keeper arrives. Identical animation times
// preserve the pose while paused. A time skip updates the levels immediately.
function setLevel(mesh, amount, blend, paused) {
  const target = Math.min(1, Math.max(0, amount));
  if (paused && mesh.target===target) return;
  mesh.scale.y += (target-mesh.scale.y)*blend;
  mesh.visible = mesh.scale.y > .001;
  // Blend the animal's reach independently of tray height. A sudden refill
  // while sniffing an empty trough should not snap the head into the feed.
  const reach = target > .001 ? 1 : 0;
  mesh.reach = THREE.MathUtils.lerp(mesh.reach ?? reach,reach,blend);
  mesh.target = target;
}
function updatePen(pen, care, ration, capacity, time) {
  const dt = time - pen.time;
  const blend = dt>0 ? 1 - Math.exp(-7*dt) : 1;
  setLevel(pen.feed, care ? care.feed / ration.fodder : 1, blend, dt===0);
  setLevel(pen.drink, care ? care.water / ration.water : 1, blend, dt===0);
  if (pen.grass) {
    setLevel(pen.grass, .16 + .84 * ((care?.grassKg ?? capacity) / capacity), blend, dt===0);
    const shape = pen.grass.geometry;
    shape.setDrawRange(0, 3*Math.round(shape.attributes.position.count*pen.grass.scale.y/3));
    const target = !care || (care.grazing && care.grassKg>=1) ? 1 : .08;
    if (dt!==0 || target!==pen.grazing) {
      pen.reach = THREE.MathUtils.lerp(pen.reach ?? target, target, blend);
      pen.grazing = target;
    }
  }
  pen.time = time;
}

const ease = t => .5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,t)));

// A little bend between stops keeps the group from marching in lockstep.
// The derivative gives the heading; it is zero at the trough and the turn.
function visit(a, pen, t, i) {
  const goat = a.rig.kind === 'goat';
  const {distance, yaw} = pen.run;
  const cycle = t / ((goat ? 19 : 13) + i*1.19);
  const pass = Math.floor(cycle), phase = cycle-pass, direction = pass%2 ? -1 : 1;
  const first = ease(phase/.21), second = ease((phase-.4)/.21), turn = ease((phase-.89)/.11);
  const middle = Math.sin(pass*1.71 + i*4)*distance*.31;
  const along = direction * (-distance + (distance+middle)*first + (distance-middle)*second);
  const bend = (goat ? .21 : .05)*Math.sin(pass*2.3 + i + 1);
  const offset = a.rig.lane + bend*(1+Math.cos(Math.PI*along/distance));
  const slope = -bend*Math.PI/distance*Math.sin(Math.PI*along/distance);
  const x = goat ? along : offset, z = goat ? offset : along;
  a.root.position.set(x*Math.cos(yaw)+z*Math.sin(yaw), a.y-(goat ? 0 : .02),
    z*Math.cos(yaw)-x*Math.sin(yaw));
  a.root.rotation.y = yaw + (goat ? -1 : 1)*Math.atan(slope) +
    (i%2 ? -1 : 1)*Math.PI*(pass+turn);

  // Hooves follow travel speed, which is highest halfway through each walk.
  const moving = 2*Math.sqrt(first*(1-first) + second*(1-second) + turn*(1-turn));
  const browse = ease((phase-.21)/.04) - ease((phase-.36)/.04);
  const atTray = ease((phase-.61)/.04) - ease((phase-.85)/.04);
  const tray = direction>0 ? pen.feed : pen.drink;
  const dip = goat ? .91 - tray.scale.y*.21 : .89 - tray.scale.y*.17;
  const nibble = (1+Math.sin(t*(goat ? 3.2 : 6.3)))/2;
  const reach = goat ? pen.reach : 1;
  const look = browse*reach + atTray*dip*tray.reach;
  a.peck = look*(.58+.42*nibble);
  return moving;
}

export function animateAnimals(actors, time, care, ration, capacity) {
  const pen = ration && actors.pen;
  if (pen) updatePen(pen, care, ration, capacity, time);
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i],
      r = a.rig,
      t = time + i * 5.37,
      goat = r.kind === "goat";
    let moving, peck;
    if (pen) {
      moving = visit(a, pen, t, i);
      peck = a.peck;
    } else {
      // Standalone animals and catalog thumbnails stay near their anchors.
      const cycle = t / (goat ? 9.5 : 6.5);
      const pass = Math.floor(cycle), phase = cycle - pass;
      const walk = Math.min(1, phase / 0.24);
      const turn = Math.max(0, (phase - 0.72) / 0.28);
      const heading = a.yaw + i * 2.4;
      const travel = (pass % 2 ? 0.22 : -0.22) * Math.cos(Math.PI * walk);
      moving = Math.sin(Math.PI * (walk + turn)) ** 2;
      a.root.position.set(
        a.x + (goat ? Math.cos(heading) : Math.sin(heading)) * travel,
        a.y - (goat ? 0 : 0.02),
        a.z + (goat ? -Math.sin(heading) : Math.cos(heading)) * travel,
      );
      a.root.rotation.y = heading + (i % 2 ? -1 : 1) * Math.PI * (pass + ease(turn));
      peck = Math.pow((Math.sin(t * (goat ? 1.1 : 3.1)) + 1) / 2, 4) * (1 - moving);
    }
    // The goat pivots from the base of its neck. A hen tucks its neck
    // as it pecks so the beak can reach the soil without losing the body.
    if (!goat) r.head.position.y = 0.36 - peck * 0.11;
    r.head.rotation.set(
      goat ? 0 : peck * 1.36,
      Math.sin(t * 0.6) * 0.12,
      goat ? -peck * 1.45 : 0,
    );
    r.tail.rotation.x = Math.sin(t * 3.3) * 0.12;
    const step = t * (goat ? 7 : 16);
    const swing = Math.sin(step) * moving * (goat ? .26 : -.43);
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
