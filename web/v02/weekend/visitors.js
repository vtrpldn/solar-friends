import { createResident, animateResident } from '../residents/rig.js';
import { communityVisitors } from './village-life.js';
import { mergeRigColours } from './model-batching.js';
import { route, PROJECTS } from './simulation.js';
import { roadExit } from './road-layout.js';

// Neighbours and course participants at an event, and callers from the farms.
// They are never saved: the simulation only keeps how many came and where they
// stand. Here they walk in from the gate along the way residents would take,
// and walk home again once the simulation stops listing them.
const SHIRTS = ['#c98f5a', '#6f8f7a', '#b9665a', '#8a7fa8', '#d1b565', '#5f86a0'];
const SKIN = ['#8d573a', '#bb8055', '#a66a45', '#c08a62', '#7b4a31', '#b77b4e'];
// Map cells a second, a resident's unhurried pace (simulation.js).
export const VISITOR_PACE = .9;

// The way from the gate to a spot, as points with the distance left to walk from each.
export function wayIn(s, target, find = route) {
  const gate = roadExit(s), end = {x: target.x, z: target.z};
  const cells = find(s, gate, {x: Math.round(end.x), z: Math.round(end.z)}) || [];
  const points = [gate, ...cells, end];
  let left = 0;
  for (let i = points.length - 1; i >= 0; i--) {
    if (i < points.length - 1) left += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
    points[i] = {x: points[i].x, z: points[i].z, left};
  }
  return points;
}
// Where someone with `left` cells still to walk is, and the point they are heading for.
export function along(path, left) {
  if (left >= path[0].left) return null;
  let i = 0;
  while (i < path.length - 2 && path[i + 1].left > left) i++;
  const a = path[i], b = path[i + 1], span = a.left - b.left, t = span ? (a.left - left) / span : 1;
  return {x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ahead: b, behind: a};
}

export function createVisitors(scene, { world, finish = model => model, extra = () => [] }) {
  const pool = new Map();
  // `person` is a cast id drawn as that person's own model; everyone else is a neighbour.
  const make = ({look, person}) => {
    const root = createResident(person || 'resident');
    root.traverse(o => {
      if (!o.isMesh || person) return;
      const hex = o.material.color.getHexString(), color = hex === 'd3ad58' ? SHIRTS[look] : hex === 'b87950' ? SKIN[look] : null;
      if (color) { o.material = o.material.clone(); o.material.color.set(color); }
    });
    mergeRigColours(finish(root));
    scene.add(root);
    return root;
  };
  const discard = (key, g) => {
    scene.remove(g);
    g.traverse(o => { if (o.isMesh && (o.material.userData?.visitor || o.userData.ownedMaterial)) { o.material.dispose(); if (o.userData.ownedMaterial) o.geometry.dispose(); } });
    pool.delete(key);
  };
  const place = (g, at, towards, pose, time, dt, look) => {
    g.visible = true;
    g.position.copy(world(at.x, at.z));
    const to = world(towards.x, towards.z);
    // The last step of a walk ends on the spot it was facing. Keep the heading.
    if (Math.hypot(to.x - g.position.x, to.z - g.position.z) > .05) g.rotation.y = Math.atan2(to.x - g.position.x, to.z - g.position.z);
    animateResident(g.rig, pose, pose === 'dance' ? time : time + look * 1.3, dt);
  };
  return {
    count: () => pool.size,
    // People in view, for labels and checks: {key, name, farm, x, z, walking}.
    list: () => [...pool].filter(([, g]) => g.visible).map(([key, g]) => ({key, ...g.userData.visitor})),
    update(s, time, dt) {
      const visitors = [...communityVisitors(s, PROJECTS), ...extra(s)], seen = new Set();
      for (const v of visitors) {
        seen.add(v.key);
        let g = pool.get(v.key);
        if (!g) pool.set(v.key, g = make(v));
        const state = g.userData.visitor ??= {name: v.name, farm: v.farm, ownWalk: v.ownWalk};
        if (v.arrive > 0 || state.path) state.path ??= wayIn(s, v);
        const walking = v.arrive > 0 && along(state.path, v.arrive * VISITOR_PACE);
        state.look = v.look; state.left = 0; state.walking = v.arrive > 0;
        Object.assign(state, walking ? {x: walking.x, z: walking.z} : {x: v.x, z: v.z});
        if (v.arrive > 0 && !walking) g.visible = false; // still beyond the gate
        else if (walking) place(g, walking, walking.ahead, 'walk', time, dt, v.look);
        else place(g, v, v.facing, v.pose, time, dt, v.look);
      }
      // Whoever is no longer listed walks back to the gate and is gone.
      for (const [key, g] of pool) if (!seen.has(key)) {
        const state = g.userData.visitor;
        // A row with `ownWalk` moves itself in the simulation: unlisted means indoors or gone.
        if (!g.visible || !state || state.ownWalk) { discard(key, g); continue; }
        state.path ??= wayIn(s, state);
        state.left += dt * VISITOR_PACE; state.walking = true;
        const at = along(state.path, state.left);
        if (!at) { discard(key, g); continue; }
        Object.assign(state, {x: at.x, z: at.z});
        place(g, at, at.behind, 'walk', time, dt, state.look);
      }
    },
  };
}
