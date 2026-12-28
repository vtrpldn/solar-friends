import {landIndex} from './wild-land.js';

// Tells whether anything has been placed, moved, turned, resized, repaved, finished, felled or
// removed since the last look. Which roads meet, what foundations cover, the yards, the ground's
// shading and the wild plants all follow from that, so they need working out again only then.
// Trees are the bulk of a plot, but a wild tree never moves and nothing else is ever felled.
export function watchLayout(defs) {
  let land, revision, trees = [], felled = [], sites = [];
  return s => {
    const now = landIndex(s, defs);
    let moved = now !== land || s.mainRoad?.revision !== revision;
    revision = s.mainRoad?.revision;
    if (now !== land) {
      const tended = new Set(now.tended);
      land = now; felled = []; sites = [];
      trees = s.projects.filter(p => !tended.has(p));
    }
    for (let i = 0; i < trees.length; i++) if (felled[i] !== !!trees[i].felled) {
      felled[i] = !!trees[i].felled;
      moved = true;
    }
    for (let i = 0; i < now.tended.length; i++) {
      const p = now.tended[i], was = sites[i], done = p.work >= defs[p.key].work, [width, depth] = p.fieldSize || [];
      if (was && was.x === p.x && was.z === p.z && was.rotation === p.rotation && was.done === done &&
        was.finish === p.roadFinish && was.width === width && was.depth === depth) continue;
      sites[i] = {x: p.x, z: p.z, rotation: p.rotation, done, finish: p.roadFinish, width, depth};
      moved = true;
    }
    return moved;
  };
}
