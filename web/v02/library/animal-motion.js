import * as THREE from "three";
// The jointed models come from livestock.js, which describes their legs in `animalRig`.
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
// Young animals trail one adult along the same walk, a moment later and to one side.
function visit(a, pen, t, i, lane = a.rig.lane) {
  const goat = a.rig.kind === 'goat';
  const {distance, yaw} = pen.run;
  const cycle = t / ((goat ? 19 : 13) + i*1.19);
  const pass = Math.floor(cycle), phase = cycle-pass, direction = pass%2 ? -1 : 1;
  const first = ease(phase/.21), second = ease((phase-.4)/.21), turn = ease((phase-.89)/.11);
  const middle = Math.sin(pass*1.71 + i*4)*distance*.31;
  const along = direction * (-distance + (distance+middle)*first + (distance-middle)*second);
  const bend = (goat ? .21 : .05)*Math.sin(pass*2.3 + i + 1);
  const offset = lane + bend*(1+Math.cos(Math.PI*along/distance));
  const slope = -bend*Math.PI/distance*Math.sin(Math.PI*along/distance);
  const x = goat ? along : offset, z = goat ? offset : along;
  a.root.position.set(x*Math.cos(yaw)+z*Math.sin(yaw), a.y,
    z*Math.cos(yaw)-x*Math.sin(yaw));
  a.root.rotation.y = yaw + (goat ? -1 : 1)*Math.atan(slope) +
    (i%2 ? -1 : 1)*Math.PI*(pass+turn);

  // Hooves follow travel speed, which is highest halfway through each walk.
  const moving = 2*Math.sqrt(first*(1-first) + second*(1-second) + turn*(1-turn));
  const browse = ease((phase-.21)/.04) - ease((phase-.36)/.04);
  const atTray = ease((phase-.61)/.04) - ease((phase-.85)/.04);
  const tray = direction>0 ? pen.feed : pen.drink;
  const dip = goat ? .91 - tray.scale.y*.21 : .93 - tray.scale.y*.15;
  const nibble = (1+Math.sin(t*(goat ? 3.2 : 6.3)))/2;
  const reach = goat ? pen.reach : 1;
  const look = browse*reach + atTray*dip*tray.reach;
  a.peck = look*(.58+.42*nibble);
  return moving;
}
function trail(a, actors, time) {
  const {lead, delay, angle, distance} = a.follow, goat = a.rig.kind === 'goat';
  const t = time + lead*5.37 - delay, mother = actors[lead], {root} = a;
  const moving = visit(a, actors.pen, t, lead, mother.rig.lane);
  const heading = root.rotation.y + angle + (goat ? Math.PI/2 : 0);
  root.position.x += Math.sin(heading)*distance;
  root.position.z += Math.cos(heading)*distance;
  const own = t + a.follow.delay*7;
  a.peck = (1-moving)*Math.max(0, Math.sin(own*(goat ? .9 : 1.7)))**2*(goat ? .55 : .6+.4*Math.sin(own*7));
  // Kids break into little jumps between ordinary steps.
  if (goat) root.position.y += .13*moving*THREE.MathUtils.smoothstep(Math.sin(own*.8), .1, .5)*Math.max(0, Math.sin(own*8.5));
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
      moving = a.follow ? trail(a, actors, time) : visit(a, pen, t, i);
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
        a.y,
        a.z + (goat ? -Math.sin(heading) : Math.cos(heading)) * travel,
      );
      a.root.rotation.y = heading + (i % 2 ? -1 : 1) * Math.PI * (pass + ease(turn));
      peck = Math.pow((Math.sin(t * (goat ? 1.1 : 3.1)) + 1) / 2, 4) * (1 - moving);
    }
    // The goat pivots from the base of its neck. A hen tucks its neck
    // as it pecks so the beak can reach the soil without losing the body.
    const step = t * (goat ? 7 : 16) * (a.follow ? 1.7 : 1);
    if (!goat) {
      r.head.position.y = r.neck * (1 - peck * .45);
      // Walking birds hold the head still, then thrust it forward to catch up.
      a.thrust ??= r.head.position.z;
      r.head.position.z = a.thrust + .06 * r.neck * Math.sin(step * 2) * moving;
    }
    r.head.rotation.set(
      goat ? 0 : peck * 1.36,
      Math.sin(t * 0.6) * 0.12,
      goat ? -peck * 1.53 : 0,
    );
    r.tail.rotation.x = Math.sin(t * 3.3) * 0.12;
    for (let j = 0; j < r.legs.length; j++) {
      // A goat sets its feet down one at a time: hind, then front, on each side.
      const phase = step - (goat ? [0, Math.PI, Math.PI/2, Math.PI*1.5][j] : j*Math.PI);
      const swing = Math.sin(phase) * moving * (goat ? .3 : -.43);
      // Tilting a flat sole changes its reach. Keep the supporting foot
      // planted at its lowest edge while the lifted one swings forward.
      const lean = Math.sin(swing) * (goat ? -1 : 1);
      const support = r.reach * Math.cos(swing) + Math.max(lean * r.front, -lean * r.back);
      const leg = r.legs[j];
      leg.rotation[goat ? "z" : "x"] = swing;
      leg.position.y = support + Math.max(0, Math.cos(phase) * moving * r.reach * (goat ? .1 : .15));
    }
  }
}
