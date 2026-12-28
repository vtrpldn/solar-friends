import { createResident, animateResident } from '../residents/rig.js';
import { communityVisitors } from './village-life.js';
import { stayingGuests } from './guest-stays.js';
import { mergeRigColours } from './model-batching.js';

// Neighbours and course participants at a running event. They are drawn where
// the event is and never saved: the simulation only keeps how many came.
// Guests who stay the night are drawn here too, wherever the simulation has them.
const SHIRTS = ['#c98f5a', '#6f8f7a', '#b9665a', '#8a7fa8', '#d1b565', '#5f86a0'];
const SKIN = ['#8d573a', '#bb8055', '#a66a45', '#c08a62', '#7b4a31', '#b77b4e'];
export function createVisitors(scene, { world, finish = model => model }) {
  const pool = new Map();
  const make = (look, person) => {
    const root = createResident(person || 'resident');
    // Someone from the wider cast looks like themselves.
    if (!person) root.traverse(o => {
      if (!o.isMesh) return;
      const hex = o.material.color.getHexString(), color = hex === 'd3ad58' ? SHIRTS[look] : hex === 'b87950' ? SKIN[look] : null;
      if (color) { o.material = o.material.clone(); o.material.color.set(color); }
    });
    mergeRigColours(finish(root));
    scene.add(root);
    return root;
  };
  return {
    count: () => pool.size,
    update(s, time, dt) {
      const visitors = [...communityVisitors(s), ...stayingGuests(s)], seen = new Set();
      for (const v of visitors) {
        seen.add(v.key);
        let g = pool.get(v.key);
        if (!g) pool.set(v.key, g = make(v.look, v.person));
        g.position.copy(world(v.x, v.z));
        const to = world(v.facing.x, v.facing.z);
        // The last step of a walk ends on the spot it was facing. Keep the heading.
        if (Math.hypot(to.x - g.position.x, to.z - g.position.z) > .05) g.rotation.y = Math.atan2(to.x - g.position.x, to.z - g.position.z);
        animateResident(g.rig, v.pose, v.pose==='dance'?time:time + v.look * 1.3, dt);
      }
      for (const [key, g] of pool) if (!seen.has(key)) {
        scene.remove(g);
        g.traverse(o => { if (o.isMesh && (o.material.userData?.visitor || o.userData.ownedMaterial)) { o.material.dispose(); if (o.userData.ownedMaterial) o.geometry.dispose(); } });
        pool.delete(key);
      }
    },
  };
}
