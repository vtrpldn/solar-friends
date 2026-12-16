import * as THREE from 'three';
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
const clamp = THREE.MathUtils.clamp;

function playDrum({hips, head, arms}, time, reach) {
  const pulse = tau*time/beat;
  hips.position.y = .9;
  hips.rotation.y = .07*Math.sin(pulse/4);
  head.rotation.x = .16+.08*Math.cos(pulse);
  head.rotation.z = .05*Math.sin(pulse/2);
  for (const [i, arm] of arms.entries()) {
    const side = i ? 1 : -1;
    const lift = .5-.5*side*Math.cos(pulse);
    // Accented downbeat, lighter alternating taps. Rest the palm on the skin
    // at the bottom of the stroke instead of driving the hand through it.
    reach(arm, .199 + lift*(.136+.036*Math.sin(pulse/4)), .352+.023*Math.sin(pulse),
      side*(.081+.068*lift));
  }
}

function paint({hips, head, arms, brush, palette}, time, reach) {
  // The easel face is 55 cm away, including a little relief on the paint.
  // Follow the brush with the eyes, then draw back to study the picture.
  hips.position.y = .9;
  const pause = (.5+.5*Math.cos(time*1.38))**9;
  const x = .09+.115*Math.sin(time*3.5);
  const y = 1.29+.108*Math.sin(time*1.8);
  reach(arms[1], y-.046-hips.position.y-.18*pause, .342-.079*pause, x+.032);
  reach(arms[0], .08+.02*Math.sin(time*1.38), .315, -.212);
  head.rotation.x = .18+.11*pause-(y-1.29)*.8;
  head.rotation.y = x*.82;
  head.rotation.z = .13*pause;
  // Counter the wrist rotation so the brush tip always reaches the same
  // plane and the paint stays level in the other hand.
  brush.quaternion.copy(arms[1].shoulder.quaternion).multiply(arms[1].elbow.quaternion).invert();
  palette.quaternion.copy(arms[0].shoulder.quaternion).multiply(arms[0].elbow.quaternion).invert();
}

function dominoes({hips, head, legs, arms, domino}, time, reach) {
  // Players on opposite stools take turns three seconds apart. A tile
  // slides out on one turn and back on the next, without a visible reset.
  const turn = THREE.MathUtils.euclideanModulo(time, 12);
  const t = turn%6;
  const play = smooth(t, .25, 1.1) - smooth(t, 2.05, 2.86);
  const slide = smooth(t, 1.15, 1.99);
  const across = turn < 6 ? slide : 1-slide;
  const glance = smooth(t, 2.87, 3.75) - smooth(t, 4.4, 5.75);
  const tilt = .15+.34*play;
  hips.position.y = .576; // .46 m seat plus the rounded base of the torso.
  hips.rotation.x = tilt;
  head.rotation.x = .38-tilt*.5-.29*glance;
  head.rotation.z = .092*glance;
  head.rotation.y = .1*play;
  for (const leg of legs) {
    leg.hip.rotation.x = -1.423-tilt;
    leg.knee.rotation.x = 1.423;
  }
  domino.position.set(.208-.099*across, .785, .495+.119*across);
  // Solve in the leaning torso's coordinates. Lift over the table edge
  // before reaching the tile and again as the hand returns to the lap.
  const dy = .133+.153*play+.28*play*(1-play);
  const z = .265+(domino.position.z-.265)*play;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  reach(arms[1], dy*c+z*s, z*c-dy*s, .248+(domino.position.x-.248)*play);
  reach(arms[0], .13*c+.252*s, .252*c-.13*s, -.237);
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

const footAngles = new THREE.Euler();
function dance({hips, head, legs, arms}, time) {
  const step = THREE.MathUtils.euclideanModulo(time/beat, 4);
  const pulse = tau*step, sway = Math.sin(pulse/4);
  hips.position.x = -.118*Math.cos(pulse/4);
  hips.position.y = .87+.012*Math.cos(pulse);
  hips.rotation.z = .052*sway;
  head.rotation.z = -.08*sway;
  head.rotation.y = .15*Math.sin(pulse/2);
  head.rotation.x = -.06+.044*Math.sin(pulse);

  // Side, close, side, close. The support foot stays fixed in world space
  // as the hips pass over it. Solve the two leg segments to each shoe,
  // accounting for its forward offset below the knee.
  for (const [i, leg] of legs.entries()) {
    const side = i ? 1 : -1;
    const swing = i ? smooth(step, 0, 1)-smooth(step, 3, 4)
      : smooth(step, 1, 2)-smooth(step, 2, 3);
    const lift = .057*Math.sin(Math.PI*swing);
    const dx = .125*side+.19*(swing-.5)-hips.position.x-leg.hip.position.x*Math.cos(hips.rotation.z);
    const dy = hips.position.y+leg.hip.position.x*Math.sin(hips.rotation.z)-.065-lift;
    const length = Math.hypot(dx, dy);
    const thigh = .38, shin = Math.hypot(.455, .055);
    const bend = Math.acos(clamp((length*length+.055**2-thigh**2-shin**2)/(2*thigh*shin), -1, 1));
    const pitch = -Math.atan2(shin*Math.sin(bend), thigh+shin*Math.cos(bend))-Math.atan2(.055, length);
    const roll = Math.atan2(dx, dy)-hips.rotation.z;
    leg.hip.quaternion.setFromEuler(footAngles.set(pitch, 0, roll, 'ZXY'));
    leg.knee.rotation.x = bend+Math.atan2(.055, .455);
    leg.shoe.quaternion.copy(hips.quaternion).multiply(leg.hip.quaternion).multiply(leg.knee.quaternion).invert();
    const {shoulder, elbow} = arms[i];
    shoulder.rotation.z = side*(.48+.18*Math.sin(pulse/2)+.2*side*sway);
    shoulder.rotation.x = -.56+side*.21*Math.sin(pulse/2);
    elbow.rotation.x = -1.18+.17*Math.sin(pulse);
    elbow.rotation.z = -.33*side;
  }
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
