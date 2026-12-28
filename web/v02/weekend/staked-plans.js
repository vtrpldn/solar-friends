// A plan the village has still to talk over is pegged out where it would
// stand: four stakes, twine between them and a rag on the first stake.
// The rag is red once the friends have turned the plan down.
import * as THREE from 'three';
import {elevationAt} from './elevation.js';
import {stuckDecision} from './commons-policy.js';

const STAKE = 1.5, STRING = 1.1, CELL = 2;
const wood = new THREE.MeshStandardMaterial({color:'#8a6238', roughness:1, flatShading:true});
const waiting = new THREE.MeshStandardMaterial({color:'#f1c84c', roughness:1, flatShading:true, side:THREE.DoubleSide});
const refused = new THREE.MeshStandardMaterial({color:'#c9482b', roughness:1, flatShading:true, side:THREE.DoubleSide});
const twine = new THREE.MeshStandardMaterial({color:'#f6ecd2', roughness:1});
const strand = new THREE.CylinderGeometry(.06, .06, 1, 5);
const up = new THREE.Vector3(0, 1, 0);
const stake = new THREE.CylinderGeometry(.11, .14, STAKE, 5);
const rag = new THREE.PlaneGeometry(.9, .5);

// Cells a waiting plan would cover: {x, z, w, d}, or null when it has no place on the map.
export function stakedCells(p, sizeOf) {
  if (p.type === 'field') {
    const [x, z, size, rotation] = p.args, [w, d] = rotation % 2 ? [size[1], size[0]] : size;
    return {x, z, w, d};
  }
  if (p.type !== 'build') return null;
  const [key, x, z, rotation] = p.args, size = sizeOf(key);
  if (!size) return null;
  const [w, d] = rotation % 2 ? [size[1], size[0]] : size;
  return {x, z, w, d};
}

export function createStakedPlans(scene, sizeOf) {
  const group = new THREE.Group();
  group.name = 'staked-plans';
  scene.add(group);
  let drawn = '';
  function sync(s) {
    const queue = s.mode === 'sandbox' ? [] : s.commons?.queue || [];
    const plots = queue.map(p => ({p, cells: stakedCells(p, sizeOf)})).filter(v => v.cells);
    const key = plots.map(({p, cells}) => [p.id, p.revision, stuckDecision(p), cells.x, cells.z, cells.w, cells.d].join(':')).join('|') + '/' + (s.terrainPads?.length || 0);
    if (key === drawn) return;
    drawn = key;
    group.clear();
    for (const {p, cells} of plots) {
      const x0 = (cells.x - 32) * CELL - 1, z0 = (cells.z - 32) * CELL - 1, x1 = x0 + cells.w * CELL, z1 = z0 + cells.d * CELL;
      const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector3(x, elevationAt(x, z, s.elevationSeed, s.terrainPads), z));
      const line = [];
      corners.forEach((c, i) => {
        const post = new THREE.Mesh(stake, wood);
        post.position.set(c.x, c.y + STAKE / 2 - .15, c.z);
        post.castShadow = true;
        group.add(post);
        // The string follows the ground between two stakes.
        const next = corners[(i + 1) % 4], steps = Math.max(2, Math.round(c.distanceTo(next) / CELL));
        for (let k = 0; k <= steps; k++) {
          const x = c.x + (next.x - c.x) * k / steps, z = c.z + (next.z - c.z) * k / steps;
          line.push(new THREE.Vector3(x, elevationAt(x, z, s.elevationSeed, s.terrainPads) + STRING - .15 - Math.sin(Math.PI * k / steps) * .06, z));
        }
      });
      for (let k = 1; k < line.length; k++) {
        const a = line[k - 1], b = line[k], length = a.distanceTo(b);
        if (length < .01) continue;
        const piece = new THREE.Mesh(strand, twine);
        piece.position.copy(a).add(b).multiplyScalar(.5);
        piece.scale.y = length;
        piece.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
        group.add(piece);
      }
      const flag = new THREE.Mesh(rag, stuckDecision(p) ? refused : waiting);
      flag.position.set(corners[0].x + .48, corners[0].y + STAKE - .42, corners[0].z);
      flag.userData.proposal = p.id;
      group.add(flag);
    }
  }
  return {sync, group};
}
