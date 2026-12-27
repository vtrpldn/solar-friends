// Wild trees are most of a village's projects: a new plot has hundreds of them and a handful
// of anything else. The per-tick loops over projects and utility nodes have nothing to do for a
// tree, so they walk the lists below instead of every project.
//
// What that relies on: a project whose kind is 'wild-tree' is only ever felled (felled,
// felledAt), regrown in the same place (both fields removed, see replanting.js) or taken out of
// s.projects. It never moves, is never cultivated, stocked with
// animals, upgraded or serviced, and its utility node holds no water, power or switch.
// Give trees any of that and they must leave these shortcuts.
// verify-v02-wild-land.mjs runs villages with the shortcuts on and off and compares the saves.
let shortcuts = true;
export const wildShortcuts = () => shortcuts;
export function setWildShortcuts(on) { shortcuts = !!on; }

export const WILD_KIND = 'wild-tree';

// Inside a tick only the simulation changes the land, so an index checked once in a tick is good
// for the rest of it. What that relies on: a tick adds a project with push or swaps s.projects
// for a new array (the length or the array changes), and calls nodesChanged when it adds or
// deletes a utility node. Outside a tick anything may have happened (the player, a check poking
// at the state), so every call compares the whole list.
let ticking = false, trustedLand = null, trustedLength = 0, trustedNodes = null;
let serial = 0, carried = null;
// `follows`: the caller ran the last tick on this same state and has touched nothing since, so
// what that tick had checked by its end is still good.
export function beginTick(follows = false) {
  const outer = ticking;
  if (!outer) {
    serial++;
    if (follows && carried) [trustedLand, trustedLength, trustedNodes] = carried;
    carried = null;
  }
  ticking = true;
  return outer;
}
export function endTick(outer) {
  ticking = outer;
  if (!outer) { carried = [trustedLand, trustedLength, trustedNodes]; trustedLand = trustedNodes = null; }
}
// A number for the tick now running, 0 outside one: what was checked under it still holds.
export const tickSerial = () => ticking ? serial : 0;
// A utility node was added to or taken out of these nodes.
export function nodesChanged(nodes) { if (trustedNodes === nodes) trustedNodes = null; }

const lands = new WeakMap();
// {all, tended}: tended is s.projects without the wild trees, in the same order. The same object
// comes back until a project is added, removed or replaced, so a caller can tell whether it has
// already seen this land. (A project keeps its key for life; nothing re-keys one in place.)
export function landIndex(s, defs) {
  const all = s.projects;
  if (!shortcuts) return {all, tended: all};
  const known = lands.get(all);
  // A tick adds to the list or swaps it for a filtered one; it never reorders or replaces in place.
  if (known && trustedLand === all && trustedLength === all.length) return known;
  if (ticking) { trustedLand = all; trustedLength = all.length; }
  if (known && known.seen.length === all.length) {
    const {seen} = known;
    let i = 0;
    for (; i < all.length; i++) if (all[i] !== seen[i]) break;
    if (i === all.length) return known;
  }
  const land = {all, seen: [...all], tended: all.filter(p => defs[p.key]?.kind !== WILD_KIND)};
  lands.set(all, land);
  return land;
}
export const tendedProjects = (s, defs) => landIndex(s, defs).tended;
// The project with this id: s.projects.find(p => p.id === id) without walking hundreds of trees.
export function projectById(s, defs, id) {
  const land = landIndex(s, defs);
  if (!land.seen) return land.all.find(p => p.id === id);
  if (!land.ids) { land.ids = new Map(); for (const p of land.all) if (!land.ids.has(p.id)) land.ids.set(p.id, p); }
  return land.ids.get(id);
}
// Whether a project still has this id.
export const projectExists = (s, defs, id) => projectById(s, defs, id) !== undefined;

const nodeIndexes = new WeakMap();
// {all, live, at} for a utility system: every node, and those that are not wild trees with their
// positions in `all`. The same object comes back until a node is added, removed or replaced.
export function nodeIndex(sys) {
  if (trustedNodes === sys.nodes && shortcuts) return nodeIndexes.get(sys.nodes);
  const all = Object.values(sys.nodes);
  if (!shortcuts) return {all, live: all, at: all.map((_, i) => i)};
  if (ticking) trustedNodes = sys.nodes;
  const known = nodeIndexes.get(sys.nodes);
  if (known && known.all.length === all.length) {
    const old = known.all;
    let i = 0;
    for (; i < all.length; i++) if (all[i] !== old[i]) break;
    if (i === all.length) return known;
  }
  const live = [], at = [];
  all.forEach((n, i) => { if (n.kind !== WILD_KIND) { live.push(n); at.push(i); } });
  const index = {all, live, at};
  nodeIndexes.set(sys.nodes, index);
  return index;
}

// Most steps concern a few kinds of site, while an established village is mostly paving. This is
// the tended projects that pass a test, in the same order, worked out once per land.
// So a test may only read what a project keeps for life: its key (and with it the catalog entry)
// and its bill of materials. Whether it is finished, switched off or coming down is for the loop
// to check. With the shortcuts off this is every project, so a loop checks the kind as well.
// Make each test once, at module level: the list is kept under the function itself.
const picked = new WeakMap();
export function pickSites(land, defs, test) {
  if (!shortcuts) return land.all;
  let lists = picked.get(land);
  if (!lists) picked.set(land, lists = new Map());
  let sites = lists.get(test);
  if (!sites) lists.set(test, sites = land.tended.filter(p => test(defs[p.key], p)));
  return sites;
}
export const sitesWhere = (s, defs, test) => pickSites(landIndex(s, defs), defs, test);

// Whether any of the tended projects is still being built. Nearly all are finished, and looking
// each one up in the catalog took longer than the rest, so the work they need is kept alongside.
const workNeeded = new WeakMap();
export function anyUnfinished(tended, defs) {
  if (!shortcuts) return tended.some(p => p.work < defs[p.key].work);
  let needed = workNeeded.get(tended);
  if (!needed) workNeeded.set(tended, needed = tended.map(p => defs[p.key].work));
  for (let i = 0; i < needed.length; i++) if (tended[i].work < needed[i]) return true;
  return false;
}

// A settled wild tree's node says nothing its project does not, and a new plot has hundreds of
// them: most of a save's size. Saves leave them out and restore puts them back.
const RESTING = {charge: 0, battery: 0, enabled: true, power: 1, serviceFactor: 1, solarKw: 0, generation: 0, demand: 0, connected: false};
const RESTING_KEYS = ['id', 'kind', 'x', 'z', 'capacity', 'water', ...Object.keys(RESTING)];
const empty = list => Array.isArray(list) && list.length === 4 && list.every(n => n === 0);
function restingNode(n, p) {
  if (n.kind !== WILD_KIND || !p || n.x !== p.x || n.z !== p.z || !empty(n.capacity) || !empty(n.water)) return false;
  for (const key in RESTING) if (n[key] !== RESTING[key]) return false;
  return Object.keys(n).length === RESTING_KEYS.length;
}
// s.infrastructure.nodes without the resting wild-tree nodes, for writing a save.
export function savedNodes(s, defs) {
  const trees = new Map();
  for (const p of s.projects) if (defs[p.key]?.kind === WILD_KIND && p.work >= defs[p.key].work) trees.set(p.id, p);
  const nodes = {};
  for (const [id, n] of Object.entries(s.infrastructure.nodes)) if (!restingNode(n, trees.get(n?.id))) nodes[id] = n;
  return nodes;
}
// Puts back the nodes savedNodes left out. Call on a parsed save before anything reads its nodes.
export function restoreWildNodes(s, defs) {
  const nodes = s.infrastructure?.nodes;
  if (!nodes || typeof nodes !== 'object' || !Array.isArray(s.projects)) return;
  for (const p of s.projects) {
    const def = p && defs[p.key];
    if (def?.kind !== WILD_KIND || !(p.work >= def.work) || nodes[p.id]) continue;
    nodes[p.id] = {id: p.id, kind: WILD_KIND, x: p.x, z: p.z, capacity: [0, 0, 0, 0], water: [0, 0, 0, 0], ...RESTING};
  }
}
