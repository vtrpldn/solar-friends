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
