import {seaIntake} from './coast-layout.js';
import { syncInfrastructure, syncedNodeIndex, POWER_LOAD } from "./infrastructure.js";
// Reconsider automatic supply when a source empties or is switched off.
const supplied=n=>['well','water-storage','camp'].includes(n.kind)&&n.enabled&&n.water[0]>.001;
const signatures = new WeakMap();
// Connections are part of a finished building, not separate construction jobs.
export function autoConnectUtilities(s, defs) {
  const sys = syncInfrastructure(s, defs),
    index = syncedNodeIndex(sys),
    nodes = index.all;
  const previous = signatures.get(sys);
  const unchanged = (node, old) => supplied(node)===old.supplied && node.id === old.id && node.kind === old.kind && node.x === old.x && node.z === old.z && node.desalination === old.desalination;
  // The same index means the same nodes as last time, and a wild tree does not move.
  if (previous?.index === index
    ? index.live.every((node,i) => unchanged(node, previous.nodes[index.at[i]]))
    : previous?.nodes.length === nodes.length && nodes.every((node,i) => unchanged(node, previous.nodes[i]))) {
    previous.index = index;
    return sys;
  }
  signatures.set(sys, {index, nodes: nodes.map(n => ({id:n.id,kind:n.kind,x:n.x,z:n.z,desalination:n.desalination,supplied:supplied(n)}))});
  const wanted = [], connections = new Set(), senders = new Set();
  const add = (kind, a, b) => {
    if (!a || !b || a.id === b.id) return;
    const key = `${kind}:${a.id}:${b.id}`;
    if (connections.has(key)) return;
    wanted.push({ kind, from: a.id, to: b.id });
    connections.add(key);
    senders.add(a.id);
  };
  const nearest = (target, list) => {
    let closest, best = Infinity;
    for (const node of list) {
      if (node.id === target.id) continue;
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
  for (const n of sites) {
    if (n.kind === "well") add("fresh", nearest(n,pumps), n);
    else if(n.kind === "water-storage") {add("fresh",nearest(n,suppliers),n);add("fresh",nearest(n,pumps),n);}
    // The river, wells, pumps, barrels and wetlands give water; nothing is piped back into them.
    else if (n.capacity[0] && !["river","groundwater-well","water-pump","rain-barrel","wetland"].includes(n.kind)) add("fresh", nearest(n, available.length?available:fresh), n);
    if (["garden", "greenhouse", "orchard", "grove", "coffee", "quintal"].includes(n.kind)) {
      add("fresh", nearest(n, irrigation), n);
      add("fresh", nearest(n, pumps), n);
    }
    if (n.capacity[2] && n.kind !== "wetland") add("greywater", n, nearest(n, wetlands));
    if (n.capacity[3] && !["biodigester", "banana_treatment"].includes(n.kind))
      add("sewage", n, nearest(n, treatment));
  }
  // Prim's algorithm. Each new building only needs distances to the last
  // one joined. Break ties by join order, then node order, as before.
  const powered = sites.filter(n => n.id === 0 || n.battery || POWER_LOAD[n.kind] ||
    (n.kind !== "water-storage" && senders.has(n.id)));
  let joined = powered[0];
  const pending = powered.slice(1).map(node => ({node, distance: Infinity}));
  for (let order = 0; pending.length; order++) {
    let choice;
    for (const edge of pending) {
      const d = Math.hypot(joined.x - edge.node.x, joined.z - edge.node.z);
      if (d < edge.distance) {
        edge.distance = d;
        edge.from = joined;
        edge.order = order;
      }
      if (!choice || edge.distance < choice.distance ||
          (edge.distance === choice.distance && edge.order < choice.order)) choice = edge;
    }
    add("power", choice.from, choice.node);
    joined = choice.node;
    pending.splice(pending.indexOf(choice), 1);
  }
  const old = sys.links;
  sys.links = wanted.map((l) => {
    const existing = old.find(
      (o) =>
        o.kind === l.kind &&
        ((o.from === l.from && o.to === l.to) ||
          (l.kind === "power" && o.from === l.to && o.to === l.from)),
    );
    return {
      ...l,
      id: existing?.id ?? sys.nextLink++,
      required: 1,
      work: 1,
      enabled: existing?.enabled ?? true,
      automatic: true,
    };
  });
  return sys;
}
