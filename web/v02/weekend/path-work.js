import {standsOnRoad} from './building-access.js';

// Furniture stands on the paving. Hide the surface under larger foundations
// and planted beds until the site moves or is removed, preserving its finish.
export function coveredRoadCells(projects, footprint) {
  const covered=new Set();
  if(!projects.some(p=>p.key==='road'))return covered;
  for(const p of projects){
    if(p.natural || p.felled || p.key==='road' || standsOnRoad(p.key))continue;
    const [w,d]=footprint(p);
    for(let x=p.x;x<p.x+w;x++)for(let z=p.z;z<p.z+d;z++)covered.add(x+','+z);
  }
  return covered;
}

// Keep individual cells for walking costs and supplies. IDs preserve stroke
// order even when a priority change moves a cell to the top of the queue.
export const pathId = p => p.pathId ?? p.id;
export function pathRoutes(projects, work) {
  const routes = new Map();
  for (const p of projects) {
    if (p.key !== 'road' || p.removal) continue;
    const id = pathId(p);
    if (!routes.has(id)) routes.set(id, {count:0, laid:0, head:null, tail:p});
    const route = routes.get(id);
    route.count++;
    if (p.id > route.tail.id) route.tail = p;
    if (p.work >= work) route.laid++;
    else if (!route.head || p.id < route.head.id) route.head = p;
  }
  return routes;
}
