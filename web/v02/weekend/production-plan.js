import { shell, wallArea } from '../library/physical-calibration.js';
import { industryUnits, localProcesses } from '../library/local-industry.js';
import { tendedProjects } from './wild-land.js';

export const choices = {
  foundation: { standard: 'Stone', aggregate: 'Recycled sub-base' },
  frame: { standard: 'Standard framing', beams: 'Timber beams', cane_frame: 'Bamboo frames' },
  wall: {
    standard: 'Original walls',
    adobe_bricks: 'Adobe',
    blocks: 'Pressed blocks',
    rammed: 'Taipa de pilão',
    lattice: 'Pau a pique',
    bricks: 'Fired masonry',
  },
  roof: { standard: 'Ceramic tile', thatch: 'Thatch', roofing: 'Sheet roofing' },
  finish: { standard: 'Plain', plaster: 'Natural plaster', mats: 'Woven lining' },
  fittings: {
    standard: 'Basic',
    joinery: 'Doors and windows',
    furniture: 'Doors, beds and tables',
    reclaimed: 'Reclaimed boards',
  },
};
export const modes = {
  once: 'One batch',
  stock: 'Maintain stock',
  surplus: 'Use surplus only',
  season: 'Seasonal stock',
};
export const routes = { buy: 'Buy missing supplies', hybrid: 'Make what we can', local: 'Local production only' };
export const seasons = ['Summer', 'Autumn', 'Winter', 'Spring'];
export function regionalDesign(biome) {
  if (biome === 'caatinga') return { wall: 'adobe_bricks', finish: 'plaster', fittings: 'joinery' };
  if (biome === 'cerrado') return { wall: 'rammed', frame: 'beams', finish: 'plaster' };
  return { wall: 'lattice', frame: 'cane_frame', finish: 'plaster', fittings: 'joinery' };
}
export function designBill(def, design) {
  const bill = { ...def.materials };
  if (!design) return bill;
  const replace = (id, to, factor = 1) => {
    if (!bill[id] || !to || to === 'standard') return;
    bill[to] = (bill[to] || 0) + Math.ceil(bill[id] * factor);
    delete bill[id];
  };
  if (def.kind === 'garden') {
    Object.assign(bill, { ollas: 2, trellis: 1, pipes: 1 });
    return bill;
  }
  if (def.kind === 'warehouse') {
    bill.pots = 8;
    return bill;
  }
  if (def.kind !== 'home') return bill;
  const area = def.size[0] * def.size[1] * 4;
  const areaWall = wallArea(def.size);
  if (design.wall && design.wall !== 'standard') {
    bill.earth = Math.ceil((area * shell.baseEarthKg) / 20);
    delete bill.walls;
    if (design.wall === 'lattice') {
      // One woven panel per square metre and 60 mm of daub.
      bill.lattice = Math.ceil(areaWall);
      bill.earth += Math.ceil((areaWall * 0.06 * 1600) / 20);
    } else {
      const [depth, density] = shell.walls[design.wall];
      bill[design.wall] = Math.ceil((areaWall * depth * density) / industryUnits[design.wall][1]);
    }
  }
  if (design.foundation === 'aggregate') {
    const n = Math.floor(bill.stone / 3);
    bill.stone -= n;
    bill.aggregate = n * 2;
  }
  if (design.frame === 'beams') replace('wood', 'beams', 4 / 7);
  if (design.frame === 'cane_frame') {
    replace('frames', 'cane_frame');
    replace('wood', 'seasoned', 1.5);
    replace('bamboo', 'seasoned');
  }
  if (design.roof === 'thatch' || design.roof === 'roofing') {
    delete bill.tiles;
    bill[design.roof] = Math.ceil(
      area * shell.roofFactor * (design.roof === 'thatch' ? 20 / industryUnits.thatch[1] : 1 / 2),
    );
  }
  if (design.finish && design.finish !== 'standard')
    bill[design.finish] = Math.ceil(
      areaWall * (design.finish === 'plaster' ? (0.015 * 1600) / industryUnits.plaster[1] : 1),
    );
  if (design.fittings === 'reclaimed') bill.reclaimed = 8;
  if (['joinery', 'furniture'].includes(design.fittings)) bill.joinery = 1;
  if (design.fittings === 'furniture') bill.furniture = def.beds || 1;
  return bill;
}
// Materials gathered for local buildings, until every piece is in store.
export function plannedBill(s, defs) {
  const plan = s.industry;
  const bill = plan?.active && plan.key && plan.route !== 'buy' ? designBill(defs[plan.key], plan.design) : {};
  // Homes already placed keep a claim on the parts they are waiting for.
  for (const p of tendedProjects(s, defs))
    for (const [id, n] of Object.entries(p.localSupply || {})) bill[id] = (bill[id] || 0) + n;
  return bill;
}
const sources = {};
for (const [id, r] of Object.entries(localProcesses)) {
  if (id === 'recover') continue; // Reclaiming adobe must not feed an adobe order.
  const first = Object.keys(r.output)[0];
  (sources[first] ??= []).push(id);
}
Object.assign(sources, {
  earth: ['earth'],
  stone: ['stone'],
  bamboo: ['bamboo'],
  logs: ['wood'],
  planks: ['saw_planks', 'reclaim'],
  wood: ['saw_timber', 'sawmill'],
  frames: ['frames'],
  walls: ['walls'],
  tiles: ['tile_load', 'tiles'],
  offcuts: ['split', 'beam'],
  dust: ['beam'],
});

// Allocate each unit only once, including returns already on their way home.
// Reusable moulds are borrowed for one batch and returned before the next.
export function forecastBill(s, bill, defs, recipes) {
  const stock = { ...s.materials, wood: s.wood },
    missing = {},
    steps = {},
    sites = new Set();
  for (const p of tendedProjects(s, defs))
    if (!p.removal && p.work >= defs[p.key].work && s.infrastructure.nodes[p.id]?.enabled !== false)
      sites.add(defs[p.key].kind);
  function add(items, n = 1) {
    for (const [id, q] of Object.entries(items)) stock[id] = (stock[id] || 0) + q * n;
  }
  for (const o of s.operations || [])
    if (!o.done && !o.water && !o.farm)
      add(o.haulRemaining || o.returnItems || o.harvestOutput || recipes[o.recipe]?.output || {});
  let water = 0,
    work = 0;
  function need(id, n) {
    const use = Math.min(n, stock[id] || 0);
    stock[id] = (stock[id] || 0) - use;
    n -= use;
    if (!n) return;
    const options = sources[id] || [];
    const available = options.filter((k) => sites.has(recipes[k].kind));
    // Use supplies we can actually process before planning more intermediate goods.
    const ready = available.find((k) => Object.entries(recipes[k].input).every(([item, q]) => stock[item] >= q));
    const key = ready || available[0] || options[0];
    if (!key) {
      missing[id] = (missing[id] || 0) + n;
      return;
    }
    const r = recipes[key];
    let batches = Math.ceil(n / r.output[id]);
    // A drying rack can switch from offcuts to stalks (or back) as stock
    // runs out. Reconsider the remaining fuel just as the order queue does.
    if (id === 'fuel' && ready) {
      for (const [item, q] of Object.entries(r.input))
        batches = Math.min(batches, Math.floor(stock[item] / q));
    }
    for (const [item, q] of Object.entries(r.input)) need(item, q * (item === 'formwork' ? 1 : batches));
    water += (r.water || 0) * batches;
    work += r.work * batches;
    steps[key] = (steps[key] || 0) + batches;
    add(r.output, batches);
    if (r.input.formwork) stock.formwork -= batches - 1;
    if (stock[id] < n) need(id, n);
    else stock[id] -= n;
  }
  for (const [id, n] of Object.entries(bill)) need(id, n);
  return { steps, missing, water, work, sites };
}
export function validIndustry(s, defs) {
  const p = s.industry;
  if (p === undefined) return true;
  return (
    p &&
    ['mutirao', 'separate'].every((k) => p[k] === undefined || typeof p[k] === 'boolean') &&
    typeof p.active === 'boolean' &&
    Object.hasOwn(routes, p.route) &&
    (p.key === null ||
      (Object.hasOwn(defs, p.key) &&
        ['home', 'garden', 'warehouse'].includes(defs[p.key].kind) &&
        p.key !== 'field')) &&
    p.design &&
    !Array.isArray(p.design) &&
    typeof p.design === 'object' &&
    Object.entries(p.design).every(([k, v]) => Object.hasOwn(choices, k) && Object.hasOwn(choices[k], v)) &&
    p.orders &&
    !Array.isArray(p.orders) &&
    typeof p.orders === 'object' &&
    Object.entries(p.orders).every(
      ([k, v]) =>
        Object.hasOwn(localProcesses, k) &&
        v &&
        Object.hasOwn(modes, v.mode) &&
        Number.isInteger(v.target) &&
        v.target > 0 &&
        v.target <= 10000 &&
        (v.parts === undefined || typeof v.parts === 'boolean') &&
        seasons.includes(v.season),
    )
  );
}
