import assert from 'node:assert/strict';
import * as THREE from 'three';
import {animateResident, sizeResident, createResident, poseResident, RESIDENT_IDS} from '../web/v02/residents/rig.js';

const bounds = mesh => new THREE.Box3().setFromObject(mesh, true);
const point = mesh => mesh.getWorldPosition(new THREE.Vector3());
const hand = arm => arm.elbow.localToWorld(new THREE.Vector3(0, -.25, 0));
const near = (a, b, epsilon = .001) => assert(Math.abs(a-b) < epsilon, `${a} expected near ${b}`);

for (const id of RESIDENT_IDS) {
  const actor = createResident(id), {rig} = actor;
  sizeResident(actor); // full size: a child is the same figure, drawn smaller
  const floor = () => Math.min(...rig.legs.map(l => bounds(l.shoe).min.y));
  assert(!rig.drum && !rig.brush && !rig.domino, 'No prop meshes before the first visit');

  // Strike the skin with alternating hands, with enough lift to see the beat.
  for (let i = 0; i < 4; i++) {
    poseResident(rig, 'drum', i*.3);
    const skin = point(rig.drum.getObjectByName('drumhead'));
    const tap = hand(rig.arms[1-i%2]);
    assert(Math.hypot(tap.x-skin.x, tap.z-skin.z) < .12);
    near(tap.y, skin.y+.072);
    assert(hand(rig.arms[i%2]).y > tap.y+.095);
    near(floor(), 0);
  }

  // The paint relief projects 2 cm from the canvas. Check a full sequence
  // of brush strokes, including the pause to look at the picture.
  const trace = new THREE.Box3();
  for (let i = 0; i <= 100; i++) {
    poseResident(rig, 'paint', i/20);
    assert(rig.brush.visible && rig.palette.visible && !rig.drum.visible);
    trace.expandByPoint(bounds(rig.brush).max);
    near(point(rig.brush).distanceTo(hand(rig.arms[1])), 0);
    near(point(rig.palette).distanceTo(hand(rig.arms[0])), 0);
    near(floor(), 0);
  }
  near(trace.max.z, .53, .002);
  assert(trace.min.z < .47 && trace.max.x-trace.min.x > .2);
  assert(trace.min.y > .98 && trace.max.y < 1.63);

  // The supporting shoe stays planted while the other foot steps and taps.
  for (let beat = 0; beat < 4; beat++) {
    const support = [0, 1, 1, 0][beat];
    let planted;
    for (let f = 0; f < 20; f++) {
      poseResident(rig, 'dance', (beat+f/20)*.6);
      const shoe = rig.legs[support].shoe;
      planted ??= point(shoe);
      near(point(shoe).distanceTo(planted), 0);
      near(bounds(shoe).min.y, 0);
      if (f === 10) assert(bounds(rig.legs[1-support].shoe).min.y > .05);
      assert(!rig.brush.visible && !rig.palette.visible);
    }
  }

  // A player slides the tile just under the hand, on top of the felt.
  for (const t of [1.15, 1.5, 2, 7.15, 7.5, 8]) {
    poseResident(rig, 'dominoes', t);
    const palm = hand(rig.arms[1]), tile = point(rig.domino);
    near(palm.x, tile.x);
    near(palm.z, tile.z);
    near(palm.y, tile.y+.077);
    near(bounds(rig.domino).min.y, .77);
    near(floor(), 0);
    assert(tile.z > .48 && tile.z < .625);
  }

  animateResident(rig, 'idle', 0, 1);
  for (const action of ['dominoes', 'idle']) {
    const from = rig.hips.position.clone();
    animateResident(rig, action, 0, 0);
    near(from.distanceTo(rig.hips.position), 0);
    for (let i = 1; i <= 30; i++) {
      animateResident(rig, action, i/60, 1/60);
      // The idle breathing pose moves the whole body by up to 3 mm.
      near(floor(), 0, action === 'idle' ? .004 : .001);
    }
    near(rig.hips.position.y, action === 'dominoes' ? .576 : .9, .004);
  }
  assert(![rig.domino, rig.drum, rig.brush, rig.palette].some(prop => prop.visible));
}
console.log('PASS leisure poses, drum and brush contact, dance footwork, domino slides, sitting and prop cleanup');
