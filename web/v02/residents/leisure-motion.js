import * as THREE from 'three';
import {plantFeet} from './stride.js';
import {ball, beam, box, cylinder} from '../workshop/models.js';

// Construct instruments and tools on the first visit only. Idle residents,
// visitors and the static character catalogue need none of these meshes.
function prop(parent, name, y = 0) {
  const group = new THREE.Group();
  group.name = name;
  group.position.y = y;
  parent.add(group);
  return group;
}

function makeDrum(hips) {
  const drum = prop(hips, 'hand-drum');
  for (const side of [-1, 1]) {
    beam(drum, [side*.18, .38, .1], [side*.15, .09, .32], .04, 'timber');
  }
  cylinder(drum, .158, .12, .32, 'tile', 0, -.04, .35);
  cylinder(drum, .131, .13, .045, 'teal', 0, -.19, .35);
  cylinder(drum, .171, .171, .042, 'teal', 0, .102, .35);
  cylinder(drum, .16, .16, .016, 'plaster', 0, .127, .35).name = 'drumhead';
  for (let i = 0; i < 8; i++) {
    const a = i*Math.PI/4, b = a + (i%2 ? -1 : 1)*Math.PI/4;
    beam(drum, [.169*Math.sin(a), .09, .35+.169*Math.cos(a)],
      [.138*Math.sin(b), -.17, .35+.138*Math.cos(b)], .016, 'earth');
  }
  return drum;
}

function makeBrush(arm) {
  const brush = prop(arm.elbow, 'paintbrush', -.25);
  beam(brush, [.018, -.025, -.09], [-.028, .04, .14], .019, 'timberLight');
  beam(brush, [-.023, .032, .115], [-.029, .042, .15], .026, 'stone');
  ball(brush, .021, 'teal', -.032, .046, .167, [.8, 1, 1.2], 0).name = 'bristles';
  return brush;
}

function makePalette(arm) {
  const palette = prop(arm.elbow, 'paint-palette', -.25);
  cylinder(palette, .123, .12, .025, 'earth', 0, .042, 0, 8).scale.x = 1.25;
  for (const [i, color] of ['tile', 'plaster', 'leaf', 'teal'].entries()) {
    const angle = i*1.27;
    ball(palette, .028, color, Math.sin(angle)*.092, .059, Math.cos(angle)*.073, [1, .42, 1], 0);
  }
  return palette;
}

function makeDomino(root) {
  const tile = prop(root, 'domino', .785);
  box(tile, .07, .03, .115, 'plaster');
  for (const side of [-1, 1]) cylinder(tile, .009, .009, .004, 'hair', 0, .016, side*.031, 6);
  return tile;
}

const beat = .6; // Two drum strokes per beat, four beats per dance step cycle.
const tau = 2*Math.PI;
const smooth = THREE.MathUtils.smoothstep;
const cycle = THREE.MathUtils.euclideanModulo;
const lerp = THREE.MathUtils.lerp;
const windowed = (t, a, b, c, d) => smooth(t, a, b)-smooth(t, c, d);

function playDrum(rig, time, reach) {
  const {hips,head,arms}=rig;
  const count = time/beat, pulse = tau*count;
  // The heel of each hand rests on the hide for a moment, rebounds,
  // then drops faster than it rose. Lean into the four-beat accent.
  const accent = .5+.5*Math.cos(pulse/4);
  hips.position.x = .033*Math.sin(pulse/2-.4);
  hips.position.y = .867-.013*Math.cos(pulse-.35);
  head.rotation.x = .13+(.047+.049*accent)*Math.cos(pulse-.55);
  head.rotation.z = -.065*Math.sin(pulse/2-.3);
  head.rotation.y = .095*Math.cos(pulse/4+.25);
  for (let i=0;i<2;i++) {
    const side = i ? 1 : -1;
    const t = cycle(count-(i?0:.5),1);
    const lift = windowed(t,.035,.53,.67,1);
    const rim = .5+.5*Math.cos(pulse/4 + side*.9);
    reach(arms[i], .199 + lift*(.112+.069*accent),
      .336+.036*rim+.045*lift*Math.sin(tau*t),
      side*(.067+.023*rim+.078*lift));
  }
  plantFeet(rig);
}

const feet = [new THREE.Vector3(),new THREE.Vector3()];
function paint(rig, time, reach) {
  const {hips,head,arms,brush,palette}=rig;
  // Paint in short phrases. Bring the palette in for a fresh dab, sweep
  // across the canvas, add small strokes, then lean back to judge the work.
  const t = cycle(time, 6.8);
  const load = 1-windowed(t,0,.86,6.1,6.8);
  const study = windowed(t,4.48,5.17,5.8,6.65);
  const dab = windowed(t,2.7,3.1,4.25,4.63);
  const stroke = tau*(t-.85)/1.75;
  const touch = windowed(t,.56,1.05,4.53,5.02);
  hips.position.x = .026*Math.sin(t*tau/6.8);
  hips.position.y = .88-.012*load;
  feet[0].set(-.125,.065,.04);
  feet[1].set(.125,.065,.12);
  plantFeet(rig,feet);

  const px = -.206+.086*load, py = .079+.073*load, pz = .295+.11*load;
  reach(arms[0],py,pz,px);
  const x = .083+.122*Math.sin(stroke)+.025*dab*Math.sin(stroke*3);
  const y = 1.28+.094*Math.cos(stroke*.57)+.029*dab*Math.cos(stroke*3);
  // The right hand dips the bristles into the second swatch, clear of
  // the shirt. The elbow takes the brush away from the canvas between dabs.
  const retract = .073*(1-touch)+.031*dab*(1-Math.cos(stroke*3));
  const tx = lerp(x,px+hips.position.x+.092*Math.sin(1.27),load);
  const ty = lerp(y-.097*study,hips.position.y+py+.079,load);
  const tz = lerp(.509-retract,pz+.073*Math.cos(1.27),load);
  reach(arms[1],ty-.046-hips.position.y,tz-.167,tx+.032-hips.position.x);
  head.rotation.x = .18+.08*study+.16*load-(ty-1.29)*.8;
  head.rotation.y = tx*.82+.031*touch*Math.cos(stroke);
  head.rotation.z = .13*study-.08*load;
  // Counter the wrist rotation to keep the brush on the canvas plane and
  // the palette level even when the painter shifts between their feet.
  brush.quaternion.copy(arms[1].shoulder.quaternion).multiply(arms[1].elbow.quaternion).invert();
  palette.quaternion.copy(arms[0].shoulder.quaternion).multiply(arms[0].elbow.quaternion).invert();
}

function dominoes({hips, head, legs, arms, domino}, time, reach) {
  // The players sit opposite one another, three seconds out of phase.
  // Look down before reaching, track the moving tile, then acknowledge
  // the other player's move with a glance and a small nod.
  const turn = cycle(time,12), t = turn%6;
  const play = windowed(t,.31,1.1,2.05,2.95);
  const slide = smooth(t,1.15,1.99);
  const across = turn<6 ? slide : 1-slide;
  const glance = windowed(t,2.56,3.13,3.74,4.26);
  const nod = windowed(t,4.34,4.66,4.73,5.16);
  const prepare = windowed(t,.02,.5,1.5,2.56);
  const tilt = .15+.34*play+.039*nod-.042*glance;
  hips.position.y = .576; // Seat plus the rounded base of the torso.
  hips.rotation.x = tilt;
  head.rotation.x = .36-tilt*.5-.305*glance+.094*nod+.052*prepare;
  head.rotation.z = .097*glance-.048*play;
  head.rotation.y = (.165-.093*across)*prepare+.053*Math.sin(t*tau/6);
  for (const leg of legs) {
    leg.hip.rotation.x = -1.423-tilt;
    leg.knee.rotation.x = 1.423;
  }
  domino.position.set(.208-.099*across, .785, .495+.119*across);
  // Solve in the leaning torso's coordinates. Lift over the table edge
  // before reaching the tile and again as the hand returns to the lap.
  const dy = .133+.153*play+.28*play*(1-play);
  const z = lerp(.265,domino.position.z,play);
  const c = Math.cos(tilt), s = Math.sin(tilt);
  reach(arms[1], dy*c+z*s, z*c-dy*s, lerp(.248,domino.position.x,play));
  const freeY = .13+.053*glance, freeZ = .252+.046*prepare;
  reach(arms[0], freeY*c+freeZ*s, freeZ*c-freeY*s, -.237+.047*glance);
}

// The soles on each outfit are 65 mm below their ankle origins. Follow
// the chain in resident coordinates, independent of terrain and orientation.
const sole = new THREE.Vector3();
export function footHeight(rig) {
  let floor = Infinity;
  for (const leg of rig.legs) {
    sole.set(0, -.065, 0);
    for (let joint = leg.shoe; joint !== rig.root; joint = joint.parent) {
      sole.applyQuaternion(joint.quaternion).add(joint.position);
    }
    floor = Math.min(floor, sole.y);
  }
  return floor;
}

function dance(rig, time) {
  const {hips, head, arms} = rig;
  const step = cycle(time/beat, 4), pulse = tau*step;
  const sway = Math.sin(pulse/4), swing = Math.sin(pulse/2);
  const flourish = windowed(step,1.06,1.83,2.03,2.91);
  // Shift onto the supporting leg before the next foot leaves the floor.
  // The knees take the landing, shoulders lead the turn, the head follows.
  hips.position.x = -.12*Math.cos(pulse/4-.12);
  hips.position.y = .864-.016*Math.cos(pulse-.47);
  hips.rotation.z = .067*sway;
  hips.rotation.y = .103*Math.sin(pulse/2+.4);
  head.rotation.z = -.103*Math.sin(pulse/4-.26);
  head.rotation.y = .166*Math.sin(pulse/2-.47);
  head.rotation.x = -.044+.047*Math.sin(pulse-.57)-.058*flourish;

  // Side, close, side, close. A foot sweeps slightly forward on the way
  // back, with the other shoe planted at a fixed point in the courtyard.
  for (let i=0;i<2;i++) {
    const side = i ? 1 : -1;
    const travel = i ? smooth(step,0,1)-smooth(step,3,4)
      : smooth(step,1,2)-smooth(step,2,3);
    const lift = Math.sin(Math.PI*travel);
    feet[i].set(.125*side+.19*(travel-.5),.065+.073*lift,.055+.052*lift);
    const {shoulder, elbow} = arms[i];
    shoulder.rotation.z = side*(.48+.19*swing+.22*side*sway+(i ? .74 : .18)*flourish);
    shoulder.rotation.x = -.47+side*.29*Math.sin(pulse/2+.18);
    elbow.rotation.x = -1.07+.216*Math.sin(pulse-.53)-.19*flourish;
    elbow.rotation.z = side*(-.36+.22*Math.sin(pulse/2-.41)+.29*flourish);
  }
  plantFeet(rig,feet);
}

export function poseLeisure(rig, action, time, reach, scale) {
  if (action === 'drum') {
    rig.drum ??= makeDrum(rig.hips);
    playDrum(rig, time, reach);
  } else if (action === 'paint') {
    rig.brush ??= makeBrush(rig.arms[1]);
    rig.palette ??= makePalette(rig.arms[0]);
    paint(rig, time, reach);
  } else if (action === 'dominoes') {
    rig.domino ??= makeDomino(rig.root);
    dominoes(rig, time, reach);
  } else if (action === 'dance') dance(rig, time);

  if (rig.drum) rig.drum.visible = action === 'drum';
  if (rig.brush) rig.brush.visible = rig.palette.visible = action === 'paint';
  if (rig.domino) rig.domino.visible = action === 'dominoes';
  if (rig.drum?.visible) rig.drum.scale.setScalar(scale);
  if (rig.brush?.visible) {
    rig.brush.scale.setScalar(scale);
    rig.palette.scale.setScalar(scale);
  }
  if (rig.domino?.visible) rig.domino.scale.setScalar(scale);
}
