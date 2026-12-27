import {seaIntake} from './coast-layout.js';
import { syncInfrastructure, syncedNodeIndex, hasPowerService, isTrough, troughSurplus } from "./infrastructure.js";
import {ensureLines, linesKey, pruneLines, utilityGroups} from "./utility-lines.js";
// A store can supply homes even when its entire stock is reserved for residents.
const supplied=n=>['well','water-storage','camp'].includes(n.kind)&&n.enabled&&n.water[0]>.001;
const signatures = new WeakMap();
// Power is bidirectional. Rebuilding the tree can reverse an existing line.
const powerPair = (a,b) => a < b ? `${a}:${b}` : `${b}:${a}`;
// Connections are part of a finished building, not separate construction jobs.
export function autoConnectUtilities(s, defs) {
  const sys = syncInfrastructure(s, defs),
    index = syncedNodeIndex(sys),
    nodes = index.all;
  ensureLines(sys, index);
  pruneLines(sys);
  const previous = signatures.get(sys), lines = linesKey(sys);
  const hasTrough = index.live.some(isTrough);
  const surplus = n => hasTrough && supplied(n) && troughSurplus(s,n) > 0;
  const unchanged = (node, old) => supplied(node)===old.supplied && surplus(node)===old.surplus && node.id === old.id && node.kind === old.kind && node.x === old.x && node.z === old.z && node.desalination === old.desalination;
  // The same index means the same nodes as last time, and a wild tree does not move.
  if (previous?.lines === lines && (previous.index === index
    ? index.live.every((node,i) => unchanged(node, previous.nodes[index.at[i]]))
    : previous.nodes.length === nodes.length && nodes.every((node,i) => unchanged(node, previous.nodes[i])))) {
    previous.index = index;
    return sys;
  }
  signatures.set(sys, {index, lines, nodes: nodes.map(n => ({id:n.id,kind:n.kind,x:n.x,z:n.z,desalination:n.desalination,supplied:supplied(n),surplus:surplus(n)}))});
  const wanted = [], connections = new Set();
  const add = (kind, a, b) => {
    if (!a || !b || a.id === b.id) return;
    const key = `${kind}:${a.id}:${b.id}`;
    if (connections.has(key)) return;
    wanted.push({ kind, from: a.id, to: b.id });
    connections.add(key);
  };
  // Pipes only reach sites close together or joined by a line the player laid.
  const pipes = utilityGroups(sys, 'pipe', index);
  const nearest = (target, list) => {
    let closest, best = Infinity;
    for (const node of list) {
      if (node.id === target.id || !pipes.same(node, target)) continue;
      const distance = Math.hypot(node.x - target.x, node.z - target.z);
      if (distance < best || (distance === best && node.id < closest.id)) {
        best = distance;
        closest = node;
      }
    }
    return closest;
  };
  const sites = index.live;
  const wetlands = sites.filter(n => n.kind === "wetland");
  const irrigation = sites.filter(n => n.kind === "rain-barrel");
  const treatment = sites.filter(n => n.kind === "biodigester" || n.kind === "banana_treatment");
  const suppliers = sites.filter((n) => n.kind === "well");
  // An unfinished saline intake must not take over a working freshwater line.
  const pumps=sites.filter(n=>n.kind==='water-pump' && (n.desalination || !seaIntake(n.x,n.z,s.landSeed)));
  const tanks=sites.filter(n=>n.kind==="water-storage");
  const fresh = suppliers.length || tanks.length ? [...suppliers,...tanks] : [sys.nodes[0]];
  const available=fresh.filter(supplied);
  const troughSources=available.filter(surplus);
  for (const n of sites) {
    if (n.kind === "well") add("fresh", nearest(n,pumps), n);
    else if(n.kind === "water-storage") {add("fresh",nearest(n,suppliers),n);add("fresh",nearest(n,pumps),n);}
    else if(isTrough(n) && troughSources.length) add("fresh",nearest(n,troughSources),n);
    // The river, wells, pumps, barrels and wetlands give water; nothing is piped back into them.
    else if (n.capacity[0] && !["river","groundwater-well","water-pump","rain-barrel","wetland"].includes(n.kind)) add("fresh", nearest(n, available) || nearest(n, fresh), n);
    if (["garden", "greenhouse", "orchard", "grove", "coffee", "quintal"].includes(n.kind)) {
      add("fresh", nearest(n, irrigation), n);
      add("fresh", nearest(n, pumps), n);
    }
    if (n.capacity[2] && n.kind !== "wetland") add("greywater", n, nearest(n, wetlands));
    if (n.capacity[3] && !["biodigester", "banana_treatment"].includes(n.kind))
      add("sewage", n, nearest(n, treatment));
  }
  // Passive pipe endpoints must not reroute electrical lines when water supplies change.
  const powered = sites.filter(n => hasPowerService(sys, n));
  const cables = utilityGroups(sys, 'power', index);
  // Prim's algorithm, one tree per group of sites that cables can reach. Each new building only needs distances to the last
  // one joined. Break ties by join order, then node order, as before.
  let joined = powered[0];
  const pending = powered.slice(1).map(node => ({node, distance: Infinity}));
  for (let order = 0; pending.length; order++) {
    let choice;
    for (const edge of pending) {
      const d = cables.direct(joined, edge.node) ? Math.hypot(joined.x - edge.node.x, joined.z - edge.node.z) : Infinity;
      if (d < edge.distance) {
        edge.distance = d;
        edge.from = joined;
        edge.order = order;
      }
      if (!choice || edge.distance < choice.distance ||
          (edge.distance === choice.distance && edge.order < choice.order)) choice = edge;
    }
    if (choice.distance < Infinity) add("power", choice.from, choice.node);
    joined = choice.node;
    pending.splice(pending.indexOf(choice), 1);
  }
  const old = sys.links;
  // Empty tanks can temporarily displace a pipe. Remember its switch by
  // endpoint across saves without applying it to the replacement supply.
  const off = new Set(Array.isArray(sys.inactiveFreshRoutes) ? sys.inactiveFreshRoutes : []);
  // Keep a switch only for that exact pair while a different path is in use.
  const powerOff = new Set();
  if (Array.isArray(sys.inactivePowerRoutes)) {
    for (const key of sys.inactivePowerRoutes) {
      if (typeof key !== 'string') continue;
      const [a,b] = key.split(':').map(Number);
      if (sys.nodes[a] && sys.nodes[b] && key === powerPair(a,b)) powerOff.add(key);
    }
  }
  for (const l of old) {
    if (l.automatic && l.kind === 'power' && l.enabled === false && sys.nodes[l.from] && sys.nodes[l.to])
      powerOff.add(powerPair(l.from,l.to));
    if (l.automatic && l.kind === 'fresh' && l.enabled === false && sys.nodes[l.from] && sys.nodes[l.to])
      off.add(`fresh:${l.from}:${l.to}`);
  }
  sys.links = wanted.map((l) => {
    const existing = old.find(
      (o) =>
        o.kind === l.kind &&
        ((o.from === l.from && o.to === l.to) ||
          (l.kind === "power" && o.from === l.to && o.to === l.from)),
    );
    const wasOff = l.kind === 'power' ? powerOff.delete(powerPair(l.from,l.to)) :
      l.kind === 'fresh' && off.delete(`fresh:${l.from}:${l.to}`);
    return {
      ...l,
      id: existing?.id ?? sys.nextLink++,
      required: 1,
      work: 1,
      enabled: existing?.enabled ?? !wasOff,
      automatic: true,
    };
  });
  if (powerOff.size) sys.inactivePowerRoutes = [...powerOff];
  else delete sys.inactivePowerRoutes;
  if (off.size) sys.inactiveFreshRoutes = [...off];
  else delete sys.inactiveFreshRoutes;
  return sys;
}
