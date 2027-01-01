import {isAway} from './away.js';
import {gate} from './commons.js';
import {treatmentFactor} from './river-reaches.js';
import {irrigationOffer} from './reserve.js';
import {LAMP_HEIGHT} from './sunlight.js';
import {seaIntake} from './coast-layout.js';
import {riverPower} from './river-power.js';
import {isTidalGenerator, tidalPower} from './marine.js';
import {withdraw} from './stores.js';
import {CALCADAO,hydrologyStep,extractWater,rainCatchments,captureRain} from './hydrology.js';
import {CROP_CARE} from './biological-production.js';
import {DAY,solarFactor,rainfallRate} from './weather.js';
import {projectMaterials} from './project-materials.js';
import {landIndex, nodeIndex, nodesChanged, wildShortcuts, WILD_KIND} from './wild-land.js';
export {CALCADAO,nodeIndex};
import {serviceFactor} from "./asset-upkeep.js";
import {GRID_TARIFF,ECONOMY_REFERENCE} from "./economy-reference.js";
import {COLD_STORAGE} from './cold-storage.js';
import {spendableMoney} from './procurement-budget.js';
import {gridLive,validOutage} from './grid-outages.js';
import {creditOutlook,exportEnergy,settleCredits,validCredits} from './grid-credits.js';
import {priorityRank,untouchable,validPriorities} from './power-priority.js';
import {transact} from './finances.js';
import {CAMP_TANK_L,isToilet,toiletCapacity,toiletOpen} from './sanitation.js';
import {waterFactor} from './world-settings.js';
import {pickSites} from './wild-land.js';
import {INTERVALS} from './asset-upkeep.js';
import { riverBankAt, riverAccess } from "./river-layout.js";
// v2 port of v1 electricity and water ownership rules. No renderer dependency.
// A residential single-phase meter bills the greater of imports and a minimum.
// Our 30-day cycle prorates that floor by time on grid.
export const GRID_POWER = { capacity: ECONOMY_REFERENCE.electricity.capacityKw, tariff: GRID_TARIFF, minimumKwh: 30, cycleDays: 30 };
const CYCLE = GRID_POWER.cycleDays * DAY;
const CLOCK_EPSILON = 1e-5;
const newBill = () => ({elapsed: 0, connected: 0, imported: 0, carry: 0, unpaid: 0});

export function gridBill(grid) {
  const {elapsed, connected, imported, unpaid} = grid?.bill || newBill();
  const minimum = GRID_POWER.minimumKwh * GRID_TARIFF * (connected / CYCLE);
  return {imported, minimum, topUp: Math.max(0, minimum - imported * GRID_TARIFF),
    unpaid, daysLeft: Math.max(1, Math.ceil((CYCLE - elapsed - CLOCK_EPSILON) / DAY))};
}

// Grid money for the next few days: imports at this cycle's pace, plus whatever falls due.
export function gridCostAhead(s, days) {
  const grid = s.infrastructure?.grid, bill = grid?.bill;
  if (s.mode === 'sandbox' || !bill) return 0;
  const elapsed = bill.elapsed / DAY, left = GRID_POWER.cycleDays - elapsed;
  // The first hours of a cycle say little about a day.
  const perDay = grid.enabled && elapsed >= .5 ? bill.imported / elapsed : 0;
  let cost = bill.unpaid + perDay * days * GRID_TARIFF;
  if (left <= days) {
    const imported = bill.imported + perDay * left, connected = bill.connected / DAY + (grid.enabled ? left : 0);
    cost += Math.max(0, GRID_POWER.minimumKwh * connected / GRID_POWER.cycleDays - imported) * GRID_TARIFF;
    const {saving, shared} = creditOutlook(grid, imported - GRID_POWER.minimumKwh);
    cost -= saving + (grid.shareCredits ? shared : 0);
  }
  return cost;
}

function validGridBill(grid) {
  if (grid.bill === undefined) return true; // No readings yet.
  if (!grid.bill) return false;
  const {elapsed, connected, imported, unpaid, carry} = grid.bill;
  return [elapsed, connected, imported, unpaid].every(n => Number.isFinite(n) && n >= 0) &&
    elapsed < CYCLE && connected <= elapsed + CLOCK_EPSILON && imported <= grid.imported + 1e-5 &&
    Number.isFinite(carry) && Math.abs(carry) < 1e-9 && unpaid <= Number.MAX_SAFE_INTEGER / 100 &&
    imported <= GRID_POWER.capacity * connected * 24 / DAY + 1e-5;
}

function meterGrid(s, grid, dt) {
  if (s.mode === 'sandbox') return;
  const bill = grid.bill ??= newBill();
  // Assign imports across a billing boundary at this step's mean draw. Snap
  // floating-point drift from the 960,000 tenths of a normal 30-day cycle.
  while (dt > 0) {
    const span = bill.elapsed + dt > CYCLE + CLOCK_EPSILON ? CYCLE - bill.elapsed : dt;
    bill.elapsed += span;
    if (grid.enabled) bill.connected += span;
    // Compensate the sum of tiny draws so a near-empty month still settles
    // to the exact minimum when combined with the ledger's sub-cent carry.
    if (grid.importing > 0) {
      const draw = grid.importing * span * 24 / DAY - bill.carry;
      const total = bill.imported + draw;
      bill.carry = (total - bill.imported) - draw;
      bill.imported = total;
    }
    dt -= span;
    if (bill.elapsed >= CYCLE - CLOCK_EPSILON) {
      bill.connected = Math.round(bill.connected * 1e5) / 1e5;
      bill.unpaid += gridBill(grid).topUp;
      settleCredits(s, grid, bill.imported - GRID_POWER.minimumKwh);
      bill.elapsed = bill.connected = bill.imported = bill.carry = 0;
    }
  }
  // Keep an unpaid balance across disconnects. Only take uncommitted cash.
  // The same category as metered imports carries their fractions of a cent.
  if (bill.unpaid > 0 && s.money > 0) {
    const payment = Math.min(bill.unpaid, spendableMoney(s));
    if (payment > 0) {
      transact(s, -payment, 'electricity', 'Grid availability minimum');
      bill.unpaid -= payment;
      grid.spent += payment;
    }
  }
  // With insufficient cash, part of the outstanding bill can still be
  // sitting in the ledger as unposted consumption. Move it into arrears
  // so the full debt is visible and repayment posts that fraction once.
  if (bill.unpaid > 0 && s.finances?.fractions?.electricity < 0) {
    const pending = -s.finances.fractions.electricity / 100;
    bill.unpaid += pending;
    grid.spent = Math.max(0, grid.spent - pending);
    s.finances.fractions.electricity = 0;
  }
}
// Only these three classes can be piped or carried. Slot 1 is reserved for
// calçadão irrigation, outside the fresh water and sanitation networks.
export const LIQUIDS = ["fresh", "greywater", "sewage"];
const LIQUID_SLOT = {fresh: 0, greywater: 2, sewage: 3};
export const liquidIndex = kind => LIQUID_SLOT[kind] ?? -1;
export const POWER_LOAD = {
  'water-pump': .18, shed: .015, kitchen: .025, workshop: .025,
  greenhouse: .02, square: .025, warehouse: .02,
  coop: .01, streetlight: .015, home: .02,
  'reading-room': .015, 'community-hall': .025,
  'domino-pavilion': .01, 'music-gazebo': .01, 'dance-courtyard': .02, 'painting-garden': .01,
};
// Water in a trough is no longer available to residents. Pipes and carriers
// must both respect the source's reserve at the moment of withdrawal.
export const drinkingReserve = (s, node) => Math.min(node.capacity[0], Math.max(24, s.people.length * 10));
export const troughSurplus = (s, source) =>
  Math.max(0, source.water[0] - (source.maintainFresh ? drinkingReserve(s, source) : 0));

// These use electricity for lamps alone. Everything else they offer works by day without it.
const LIGHT_ONLY = new Set(['shed', 'square', 'warehouse', 'coop', 'reading-room', 'community-hall',
  'domino-pavilion', 'music-gazebo', 'dance-courtyard', 'painting-garden']);
export const lightOnly = kind => LIGHT_ONLY.has(kind);

export const PORCH_KW = .005;
// Full loads include any exterior fittings. Door lights stay on when the
// room is vacant. Open shelters, gardens and street lamps are all exterior.
const exteriorKW={home:PORCH_KW,workshop:.01,warehouse:.01,kitchen:0,'reading-room':0,'community-hall':0};
export function exteriorOnly(node){
  return node.lightKW>0 && node.lightKW===exteriorKW[node.kind];
}

// Build this once per night utility step. A booking, bed assignment or
// walking destination is not a visit. Use the same arrivals as the animations.
function occupiedRooms(s){
  const rooms=new Set();
  for(const r of s.people){
    if(r.action==='town')continue;
    if(r.handling?.site)rooms.add(r.handling.site);
    if(r.walk?.length)continue;
    if(r.tentPhase){
      if(r.restSite && !(r.tentPhase==='inside' && r.sleepUntil))rooms.add(r.restSite);
      continue;
    }
    const task=r.needTask;
    if(task){
      if(task.elapsed>0){
        const venue=task.gathering && s.community?.events.find(e=>e.id===task.gathering && e.phase==='running');
        rooms.add(venue?.site ?? task.site ?? (task.plated ? task.lunch?.key : task.shelf));
      }
      continue;
    }
    if(r.action==='relax' && r.downtime?.arrived)rooms.add(r.downtime.site);
    if(r.action==='service'){
      const job=s.upkeep?.jobs.find(j=>j.person===r.id && !j.done && j.work>0);
      if(job)rooms.add(job.target);
    }
    if(r.operation && (r.action==='produce'||r.action==='blocked')){
      const op=s.operations.find(o=>o.id===r.operation && !o.done && o.phase==='process');
      // A blocked route can leave a worker standing at the supply shelf.
      if(op && (r.action==='produce' || op.status==='Waiting for power' ||
          op.status==='Waiting for usable water' || op.status==='Greywater tank is full; waiting for it to be emptied'))rooms.add(op.site);
    }
  }
  return rooms;
}
// A daytime building with no electrical load reads as powered even on a
// disconnected circuit. Report whether the equipment can actually start,
// without drawing electricity until a resident is operating it.
const MACHINE_KW = .45;
const dispatch = new WeakMap();
export const machineState = node => dispatch.get(node);
export function workingMachine(s,node) {
  return (s.operations||[]).some(o=>o.site===node.id && !o.done && o.recipe!=='cold_storage' && o.phase==='process' &&
    ['Working','Waiting for power'].includes(o.status) && !o.biogas && s.people.some(r=>r.operation===o.id && ['produce','blocked'].includes(r.action) && r.energy>=25 && !r.sleepUntil));
}
function hasBuiltInPower(kind) {
  return !!POWER_LOAD[kind] || kind === "solar_farm" || kind === "hydro" || kind === "home" || kind === "camp" || kind === "shared-fridge";
}
// Capability, not instantaneous demand: lights still have a switch in daylight,
// and pumps still have one while their tanks are empty or their pipes disabled.
export function hasPowerService(sys, node) {
  if(node?.kind === "water-storage") return false;
  return !!node && (hasBuiltInPower(node.kind) || !!node.battery);
}
export function canSwitchBuilding(sys, node) {
  return !!node && node.id > 0 && hasPowerService(sys, node);
}
export function switchBuilding(sys, id) {
  const node = sys.nodes[id];
  if (!canSwitchBuilding(sys, node)) return false;
  node.enabled = !node.enabled;
  return true;
}
export const treatsSewage = n => n.kind === "banana_treatment" || n.kind === "biodigester";
export const isTrough = n => n.kind === 'goat_pasture' || n.kind === 'coop';
const emptyPens = new WeakMap();
// Running rates, in litres per hour unless noted. Sources: docs/economy-power.md.
export const WELL_RECOVERY = 250;       // WaterAid: a dug well with a handpump serves about 300 people
const PIPE_FLOW = 800;           // 25 mm pipe, 60 m long, with 2 m of head
export const SEWAGE_TREATED = 100 / 24; // Embrapa: a five-person biodigester takes about 100 L a day
const GAS_PER_LITRE = .015;      // about 25 L of gas per person per day at the village's 1.7 L of sewage
const DIGESTION_HOURS = 20 * 24; // Embrapa: at least 20 days in the tanks
export const BATTERY_RATE = .5;         // share of its capacity a lithium battery takes or gives in an hour
const CAPACITY = {
  earthworks:[40,0,0,0], press:[20,0,0,0], "bamboo-tank":[40,0,0,0],
  "supply-0": [120,0,0,0], "supply-1": [60,0,0,0],
  'groundwater-well':[40,0,0,0],
  'water-pump':[12,0,0,0],
  well: [2000, 0, 0, 0],
  "water-storage": [500, 0, 0, 0],
  home: [8, 0, 24, toiletCapacity('home')],
  kitchen: [6, 0, 24, 0],
  eco_toilet: [8, 0, 16, toiletCapacity('eco_toilet')],
  garden: [16, 0, 0, 0],
  quintal: [240, 0, 0, 0],
  calcadao: [0, CALCADAO.capacity, 0, 0],
  greenhouse: [16, 0, 0, 0],
  orchard: [16, 0, 0, 0],
  grove: [16, 0, 0, 0],
  coffee: [16, 0, 0, 0],
  goat_pasture: [40, 0, 0, 0],
  coop: [6, 0, 0, 0],
  wetland: [60, 0, 24, 0],
  biodigester: [0, 0, 0, 24],
  banana_treatment: [0, 0, 0, 40],
  "rain-barrel": [60, 0, 0, 0],
  "wash-station": [8, 0, 24, 0],
};
export const siteCapacity = kind => CAPACITY[kind] || [0, 0, 0, 0];
export function ensureInfrastructure(s) {
  const count=s.foundingCount??5, kits=Math.ceil(count/5);
  s.infrastructure ??= {
    nodes: {},
    links: [],
    nextLink: 1,
    waterVersion: 2,
    account: {
      generated: 0,
      consumed: 0,
      curtailed: 0,
      waterReceived: 8*count,
      waterUsed: 0,
      waterLost: 0,
    },
    biogas: 0,
  };
  const sys = s.infrastructure;
  if (!sys.nodes[0] || !sys.nodes[-1]) nodesChanged(sys.nodes);
  sys.account.storageLosses??=0;
  sys.grid ??= { enabled: true, imported: 0, spent: 0, importing: 0 };
  sys.nodes[0] ??= {
    id: 0,
    kind: "camp",
    x: s.stock.x,
    z: s.stock.z,
    capacity: [100*kits, 0, 120*kits, CAMP_TANK_L*kits],
    water: [8*count, 0, 0, 0],
    charge: 0,
    battery: 0,
    enabled: true,
    power: 0,
  };
  // Older saves carry the former, smaller latrine tank.
  if (sys.nodes[0].capacity[3] < CAMP_TANK_L*kits) sys.nodes[0].capacity[3] = CAMP_TANK_L*kits;
  sys.nodes[0].maintainFresh ??= true;
  sys.nodes[0].maintainSanitation ??= true;
  sys.nodes[-1] ??= {
    id: -1,
    kind: "river",
    x: 22,
    z: 32,
    capacity: [12, 0, 0, 0],
    water: [0, 0, 0, 0],
    charge: 0,
    battery: 0,
    enabled: true,
    power: 0,
  };
  if (s.landSeed) Object.assign(sys.nodes[-1], riverAccess(s.landSeed));
  sys.nodes[0].x = s.stock.x;
  sys.nodes[0].z = s.stock.z;
  return sys;
}
export function syncProjectNode(sys, p, defs) {
  if (p.key === "road") return;
  const def = defs[p.key];
  if (p.work < def.work) return;
  const kind = def.kind || p.key;
  const batteryHealth=Math.max(.8,1-(p.batteryAgeDays||0)/(8*365)*.2);
  const materials = projectMaterials(p, defs);
  const defaultBatteries = kind === "solar_farm" || kind === "hydro" || kind === "supply-6" ? 1 : 0;
  const battery = (materials?.batteries ?? defaultBatteries) * 4 * batteryHealth;
  const before = sys.nodes[p.id];
  if ((!before || before.x !== p.x || before.z !== p.z) && (kind === 'calcadao' || cropKinds.has(kind)))
    irrigationNetworks.delete(sys);
  if (!before) nodesChanged(sys.nodes);
  const node = sys.nodes[p.id] ??= {
    id: p.id,
    kind,
    x: p.x,
    z: p.z,
    capacity: CAPACITY[kind]?.slice() || [0, 0, 0, 0],
    water: [0, 0, 0, 0],
    charge: 0,
    battery,
    enabled: true,
    power: 0,
  };
  if (kind === 'calcadao') {
    node.irrigationReserve ??= 0;
    node.irrigationUsed ??= 0;
  }
  if(kind === "water-storage" || kind === "well")node.maintainFresh ??= true;
  if (isToilet(kind)) {
    if (node.capacity[3] === 0) node.capacity = [...CAPACITY[kind]];
    node.capacity[3] = Math.max(toiletCapacity(kind, p.key), node.water[3]);
  }
  // Collect from waste producers, leaving treatment inputs on site.
  if ((node.capacity[3] && !treatsSewage(node)) || (node.capacity[2] && kind !== "wetland"))
    node.maintainSanitation ??= true;
  node.serviceFactor=serviceFactor(p,kind);
  if(kind!=='home'){
    node.battery=battery;
    if(node.charge>battery){sys.account.curtailed+=node.charge-battery;node.charge=battery;}
  }
  node.solarKw=(materials?.panels??(kind==="solar_farm"?2:0))*.6;
  if(kind==='goat_pasture'&&node.capacity[0]<40)node.capacity[0]=40;
  if (p.key === 'goat-pasture-empty') emptyPens.set(node, p);
  if(kind==='water-pump' && (p.desalination || node.desalination))node.desalination=!!p.desalination;
  if(kind==='kitchen'||kind==='shared-fridge'){node.coldStorage=kind==='shared-fridge'||!!p.coldStorage;node.coolingEnabled=p.coolingEnabled!==false;}
  if(kind==='home'){node.solarUpgrade=!!p.solarUpgrade;node.battery=p.solarUpgrade?4*batteryHealth:0;if(node.charge>node.battery){sys.account.curtailed+=node.charge-node.battery;node.charge=node.battery;}}
  if(kind==='water-storage' && (node.kind!==kind || node.capacity[0]<500)) {
    // Existing starter tanks become passive without destroying stored water.
    node.kind=kind;node.capacity=[Math.max(500,node.water[0]),0,0,0];
  }
  if(kind==='well')node.capacity=[Math.max(2000,node.water[0]),0,0,0];
  node.x = p.x;
  node.z = p.z;
}
// Saves written while untreated water was its own class: pour it into the
// clean compartment, turn its pipes into ordinary ones and drop purification jobs.
export function retireUntreatedWater(s) {
  const sys = s.infrastructure;
  if (!sys?.nodes || sys.waterVersion === 2) { if (sys) sys.waterVersion = 2; return; }
  for (const n of Object.values(sys.nodes)) {
    if (n.kind === 'calcadao' || !Array.isArray(n.capacity) || !Array.isArray(n.water)) continue;
    n.capacity[0] += n.capacity[1] || 0; n.water[0] += n.water[1] || 0;
    n.capacity[1] = 0; n.water[1] = 0;
  }
  if (Array.isArray(sys.links)) {
    const seen = new Set();
    for (const l of sys.links) if (l.kind === 'irrigation') l.kind = 'fresh';
    // A tank fed by both kinds of pipe keeps one; the finished pipe wins.
    sys.links = [...sys.links].sort((a, b) => (b.work >= b.required) - (a.work >= a.required) || a.id - b.id)
      .filter(l => { const key = `${l.kind}:${l.from}:${l.to}`; if (l.kind !== 'power' && seen.has(key)) return false; seen.add(key); return true; })
      .sort((a, b) => a.id - b.id);
  }
  if (Array.isArray(s.operations)) {
    const dropped = new Set(s.operations.filter(o => o?.water?.purify && !o.done).map(o => o.id));
    s.operations = s.operations.filter(o => !dropped.has(o.id));
    for (const r of s.people || []) if (dropped.has(r.operation)) { r.operation = null; r.action = 'idle'; r.target = null; r.walk = []; }
    for (const o of s.operations) if (o?.water?.kind === 'irrigation') o.water.kind = 'fresh';
  }
  sys.waterVersion = 2;
}
const syncedLands = new WeakMap(), syncedNodes = new WeakMap();
// Tanks, wear and batteries are put right on every sync. A bench or a lamp has none of them: its
// node is written whole when the site is finished, and then only differs from it if it is moved.
const nodeVaries = (def, p) => {
  const kind = def.kind || p.key;
  return !!(CAPACITY[kind] || INTERVALS[kind]) || kind === 'supply-6' || (p.billOfMaterials || def.materials)?.batteries > 0;
};
const nodeSettles = (def, p) => p.key !== 'road' && !nodeVaries(def, p);
export function syncInfrastructure(s, defs) {
  const sys = ensureInfrastructure(s);
  // Wild trees are synced once; after that only a change to the project list brings them back.
  const land = landIndex(s, defs), settled = syncedLands.get(sys.nodes) === land;
  for (const p of settled ? pickSites(land, defs, nodeVaries) : s.projects) syncProjectNode(sys, p, defs);
  if (settled) for (const p of pickSites(land, defs, nodeSettles)) {
    const node = sys.nodes[p.id];
    if (!node || node.x !== p.x || node.z !== p.z || p.condition !== undefined) syncProjectNode(sys, p, defs);
  }
  if (!settled) syncedLands.set(sys.nodes, land);
  // Old saves may contain a passive structure disabled by the former blanket
  // switch. Restore its availability now that it no longer has such a control.
  const index = nodeIndex(sys), seen = syncedNodes.get(sys.nodes) === index;
  for (const node of seen ? index.live : index.all)
    if (node.enabled !== true && !hasPowerService(sys, node)) node.enabled = true;
  if (!seen) {
    syncedNodes.set(sys.nodes, index);
    irrigationNetworks.delete(sys);
  }
  return sys;
}
// The index syncInfrastructure just used; only good until anything else touches the nodes.
export const syncedNodeIndex = sys => syncedNodes.get(sys.nodes);
export function connect(s, defs, kind, from, to) {
  const sys = syncInfrastructure(s, defs),
    a = sys.nodes[from],
    b = sys.nodes[to];
  if (!a || !b || from === to)
    return "Choose two different completed buildings.";
  if (!["power", ...LIQUIDS].includes(kind)) return "Unknown connection type.";
  if (
    sys.links.some(
      (l) =>
        l.kind === kind &&
        ((l.from === from && l.to === to) ||
          (kind === "power" && l.from === to && l.to === from)),
    )
  )
    return "Already connected or planned.";
  const index = liquidIndex(kind);
  if (index >= 0 && (!a.capacity[index] || !b.capacity[index]))
    return "Both ends need storage for this water class.";

  const distance = Math.hypot(a.x - b.x, a.z - b.z),
    units = Math.max(1, Math.ceil(distance / 4));
  const recipe =
    kind === "power" ? { electrical: units } : { plumbing: units, pumps: 1 };
  for (const [id, n] of Object.entries(recipe))
    if ((s.materials[id] || 0) < n)
      return `Need ${n} ${id} for this connection.`;
  const pending=gate(s,'link',[kind,from,to],kind==='power'?['land']:['land','water'],
    'Connect '+kind+' from #'+from+' to #'+to);
  if(pending)return pending;
  for (const [id, n] of Object.entries(recipe)) {withdraw(s,id,n);s.materials[id] -= n;}
  sys.links.push({
    id: sys.nextLink++,
    from,
    to,
    kind,
    work: 0,
    required: 20 + distance * 3,
    enabled: true,
  });
  return "";
}
export function transferWater(sys, from, to, kind, amount) {
  const a = sys.nodes[from],
    b = sys.nodes[to],
    i = liquidIndex(kind);
  if (!a || !b || i < 0 || (i===0 && a.kind==='wetland')) return 0;
  const n = Math.max(
    0,
    Math.min(amount, a.water[i], b.capacity[i] - b.water[i]),
  );
  a.water[i] -= n;
  b.water[i] += n;
  return n;
}
const cropKinds = new Set(Object.values(CROP_CARE).map(c => c.kind));
const distanceSquared = (a,b) => (a.x-b.x)**2 + (a.z-b.z)**2;
const inReach = (a,b) => distanceSquared(a,b) <= CALCADAO.radius**2;
const releasable = n => n.kind==='wetland' ? (n.enabled?n.water[0]:0) : n.enabled ? Math.max(0, n.water[1] - n.irrigationReserve) : 0;

export function calcadaoStatus(sys, id) {
  const n = sys?.nodes?.[id];
  if (n?.kind !== 'calcadao') return null;
  const plots = nodeIndex(sys).live.filter(t => cropKinds.has(t.kind) && inReach(n,t)).length;
  return {stored: n.water[1], reserve: n.irrigationReserve, available: releasable(n), plots, used: n.irrigationUsed};
}
export function setCalcadaoReserve(sys, id, liters) {
  const n = sys?.nodes?.[id];
  if (n?.kind !== 'calcadao' || !Number.isFinite(liters) || liters < 0 || liters > CALCADAO.capacity) return false;
  n.irrigationReserve = liters;
  return true;
}

// Beds make many small requests each step. Rebuild the routes only on a
// move or a change to the site list, and read the live reserves on each draw.
const irrigationNetworks = new WeakMap();
const noSources = [];
function irrigationSources(sys, node) {
  if (!node.enabled || !cropKinds.has(node.kind)) return noSources;
  let network = irrigationNetworks.get(sys);
  if (!network) {
    const tanks = nodeIndex(sys).live.filter(n => n.kind === 'calcadao'||n.kind==='wetland');
    network = {tanks, routes: new Map()};
    irrigationNetworks.set(sys, network);
  }
  if (!network.tanks.length) return noSources;
  let sources = network.routes.get(node);
  if (!sources) {
    sources = network.tanks.filter(n => inReach(n,node))
      .sort((a,b) => distanceSquared(a,node)-distanceSquared(b,node) || a.id-b.id);
    network.routes.set(node, sources);
  }
  return sources;
}
export function availableWater(sys, node) {
  let total = node.water[0];
  for (const source of irrigationSources(sys,node))
    if (sys.nodes[source.id] === source) total += releasable(source);
  return total;
}
export function useWater(s, node, amount, irrigation = false) {
  // Every thirsty bed asks on every step. A site already on the network needs no setting up.
  const sys = s.infrastructure?.nodes[node] ? s.infrastructure : ensureInfrastructure(s),
    n = sys.nodes[node];
  if (!n || !Number.isFinite(amount) || amount < 0) return false;
  const drinking = ["coop", "goat_pasture"].includes(n.kind), i = 0;
  if (n.water[i] < amount) {
    const available = irrigation ? availableWater(sys,n) : n.water[i];
    if (!available || available + 1e-8 < amount) return false;
    amount = Math.min(amount, available); // Keep tank rounding out of the ledger.
  }
  if (!irrigation && !drinking && n.capacity[2] - n.water[2] < amount * 0.8)
    return false;
  // Check the full request first. A failed watering must not debit any tank.
  let remaining = amount, capturedRain=0;
  if (irrigation) for (const source of irrigationSources(sys,n)) {
    if (sys.nodes[source.id] !== source) continue;
    const take = Math.min(remaining, releasable(source));
    if(source.kind==='wetland')source.water[0]-=take;
    else {source.water[1]-=take;source.irrigationUsed+=take;capturedRain+=take;}
    remaining -= take;
    if (!remaining) break;
  }
  if(irrigation&&s.commons){
    const trial=s.commons.trials.find(t=>t.site===node);
    if(trial){
      trial.fresh=(trial.fresh||0)+remaining;
      trial.reclaimed=(trial.reclaimed||0)+Math.max(0,amount-remaining-capturedRain);
      trial.cistern=(trial.cistern||0)+capturedRain;
    }
  }
  n.water[i] = Math.max(0,n.water[i]-remaining);
  if (irrigation || drinking) sys.account.waterUsed += amount;
  else {
    n.water[2] += amount * 0.8;
    sys.account.waterUsed += amount * 0.2;
  }
  return true;
}
const powerPriority = {
  "water-pump": 0, river: 0, well: 0, camp: 0, eco_toilet: 1,
  home: 2, streetlight: 3, kitchen: 4, "shared-fridge": 4, workshop: 5,
};
const WATER_PROCESSOR_KINDS = new Set([
  'groundwater-well', 'water-pump', 'rain-barrel', 'well', 'calcadao', 'wetland', 'banana_treatment', 'biodigester',
]);
// Node kinds and active power links determine which sites process utilities
// and their service order. Equipment and available water change within that order.
const utilityNetworks = new WeakMap();
function utilityNetwork(sys, index) {
  const cached = utilityNetworks.get(sys), nodes = index.all;
  const powerLinks = sys.links.filter(l => l.kind === 'power' && l.enabled && l.work >= l.required);
  // The same index means the same nodes in the same order; only a live node's kind can differ.
  if (cached && cached.index === index && powerLinks.length === cached.links.length &&
      index.live.every((n,i) => n.id === cached.ids[i] && n.kind === cached.kinds[i]) &&
      index.live.every((n,i) => n.priority === cached.priorities[i]) &&
      powerLinks.every((l,i) => l.from === cached.links[i].from && l.to === cached.links[i].to)) {
    return cached;
  }
  const components = [], visited = new Set();
  const powerPeers=new Map();
  for(const l of powerLinks){
    if(!powerPeers.has(l.from))powerPeers.set(l.from,[]);
    if(!powerPeers.has(l.to))powerPeers.set(l.to,[]);
    powerPeers.get(l.from).push(l.to);powerPeers.get(l.to).push(l.from);
  }
  for (const root of nodes) {
    if (visited.has(root.id)) continue;
    const component = [root];
    visited.add(root.id);
    for (let i = 0; i < component.length; i++) {
      const n = component[i];
      for (const peer of powerPeers.get(n.id)||[]) {
        if (!visited.has(peer) && sys.nodes[peer]) {
          visited.add(peer);
          component.push(sys.nodes[peer]);
        }
      }
    }
    const demandOrder = component.length === 1 ? component : [...component].sort(
      (a,b) => priorityRank(a) - priorityRank(b) || (powerPriority[a.kind] ?? 6) - (powerPriority[b.kind] ?? 6) || a.id - b.id,
    );
    const passive = component.length === 1 && !hasBuiltInPower(root.kind);
    components.push({component, demandOrder, passive});
  }
  const waterProcessors = index.live.filter(n => WATER_PROCESSOR_KINDS.has(n.kind)).sort((a, b) => a.id - b.id);
  const wells = waterProcessors.filter(n => n.kind === 'groundwater-well');
  const toilets = index.live.filter(n => n.kind === 'eco_toilet' || n.kind === 'home');
  const generators = index.live.filter(n => n.kind === 'hydro');
  const network = {index, wells, toilets, generators, hasIrrigation: waterProcessors.some(n => n.kind === 'calcadao' || n.kind === 'wetland'), ids: index.live.map(n => n.id), kinds: index.live.map(n => n.kind), priorities: index.live.map(n => n.priority),
    links: powerLinks.map(l => ({from:l.from, to:l.to})), components, active: components, settled: false, waterProcessors};
  utilityNetworks.set(sys, network);
  return network;
}
// Plan only the running time needed to fill the intake this step. Wells
// are shared, so do this at dispatch, after earlier pumps have drawn water.
function pumpCycle(s, pump, wells, hours) {
  // A shore intake is saline, even where the river meets the sea. A fitted
  // pump uses its full motor to produce 24 L/h instead of moving 600 L/h.
  const marine = seaIntake(pump.x,pump.z,s.landSeed);
  const throughput = (marine ? 24 : 600) * hours * (pump.serviceFactor ?? 1);
  let room = Math.min(throughput, pump.capacity[0] - pump.water[0]);
  if (room <= 0) return;
  if (marine) {
    if (!pump.desalination) return;
    return {draws:[],desalinated:room,demand:POWER_LOAD[pump.kind] * (room / throughput)};
  }
  const reachable = [];
  for (const source of wells) {
    if (!source.enabled || source.water[0] <= 0) continue;
    const distance = Math.hypot(source.x - pump.x, source.z - pump.z);
    if (distance <= 6) reachable.push({source, distance});
  }
  reachable.sort((a,b) => a.distance-b.distance || a.source.id-b.source.id);
  const draws = [];
  let liters = 0;
  for (const {source} of reachable) {
    const take = Math.min(room, source.water[0]);
    draws.push({source, take});
    liters += take;
    room -= take;
    if (room <= 0) break;
  }
  const factor=treatmentFactor(s,pump.z);
  const river = room > 0 && riverBankAt(pump.x+.5,pump.z+.5,3,s.landSeed)
    ? Math.min(room*factor, s.hydrology.river) : 0;
  liters += river/factor;
  if (liters > 0) return {draws, river, factor, throughput, demand: POWER_LOAD[pump.kind] * (liters / throughput)};
}

export function infrastructureStep(s, defs, dt, sys = syncInfrastructure(s, defs)) {
  const hours = (dt * 0.45) / 60;
  const sun = Math.max(
    0,
    Math.sin(((((9 + (s.time * 0.45) / 60) % 24) - 6) * Math.PI) / 12),
  );
  hydrologyStep(s,dt);
  sys.grid.importing = 0;
  if (sys.grid.exporting) sys.grid.exporting = 0;
  const live = gridLive(s);
  const network = utilityNetwork(sys, nodeIndex(sys)), {waterProcessors, wells, toilets} = network;
  const occupied=sun<LAMP_HEIGHT ? occupiedRooms(s) : null;
  // Recharge once before dispatch so build order cannot starve a pump.
  for (const n of wells) {
    if (!n.enabled) continue;
    const add=extractWater(s,"groundwater",Math.min(n.capacity[0]-n.water[0],WELL_RECOVERY*hours*waterFactor(s.worldSettings?.water)));
    n.water[0]+=add;
    sys.account.waterReceived+=add;
  }
  // A wild tree standing alone is written once per network and then left out (see wild-land.js).
  const settling = !network.settled && wildShortcuts();
  for (const part of network.active) {
    const {component, demandOrder, passive} = part;
    const site = component[0];
    if (passive && site.battery === 0 && site.charge === 0 && !site.coldStorage) {
      site.generation = 0;
      site.demand = 0;
      site.power = site.enabled ? 1 : 0;
      site.connected = false;
      if (settling && site.kind === WILD_KIND) part.quiet = true;
      continue;
    }
    let generation = 0,
      stored = 0,
      capacity = 0;
    for (const n of component) {
      n.generation = 0;
      if (n.enabled && n.kind === 'hydro') {
        n.generation = isTidalGenerator(s,n) ? tidalPower(s.time) : riverPower(s, n, network.generators);
      } else if (n.enabled && n.kind === 'solar_farm') {
        n.generation = (n.solarKw ?? 1.2) * sun;
      } else if (n.enabled && n.kind === 'home' && n.solarUpgrade) {
        n.generation = .6 * sun;
      }
      const machinery=['kitchen','workshop'].includes(n.kind);
      // Keep the lighting circuit separate from refrigeration and machines.
      if(POWER_LOAD[n.kind] && n.kind!=='water-pump'){
        n.lightKW=!n.enabled || !occupied ? 0 : occupied.has(n.id) ? POWER_LOAD[n.kind] :
          (exteriorKW[n.kind] ?? POWER_LOAD[n.kind]);
      }
      n.demand = !n.enabled || n.kind==='water-pump' ? 0 : (n.lightKW || 0) +
        (machinery && workingMachine(s,n) ? MACHINE_KW : 0) + (n.coldStorage&&n.coolingEnabled!==false?COLD_STORAGE.kw:0);
      if(["solar_farm","home"].includes(n.kind))n.generation*=solarFactor(s);
      n.generation*=n.serviceFactor??1;
      generation += n.generation;
      if (n.enabled) {
        stored += n.charge;
        capacity += n.battery;
      }
    }
    const gridConnected = live && component.some(n => n.id === 0 && n.enabled);
    let gridAvailable = gridConnected ? GRID_POWER.capacity * hours : 0;
    const generated = generation * hours;
    let remainder = stored + generated,
      used = 0;
    const canImport = deficit => gridConnected && deficit > 0 && deficit <= gridAvailable + 1e-9 &&
      (s.mode === 'sandbox' || deficit * GRID_POWER.tariff <= spendableMoney(s));
    const reserve = capacity * (sys.batteryReserve || 0);
    // Batteries can only give and take so much at a time.
    const outOfReach = Math.max(0, stored - capacity * BATTERY_RATE * hours);
    // Keep water services running before workshop equipment when supply is tight.
    for (const n of demandOrder) {
      const cycle = n.enabled && n.kind==='water-pump' && pumpCycle(s,n,wells,hours);
      if (cycle) n.demand = cycle.demand;
      const need = n.demand * hours;
      // Batteries hold a reserve back for essential loads, which touch it only when the grid can't help.
      let available = Math.max(0, remainder - Math.max(outOfReach, untouchable(n, stored, reserve)));
      if (available < need && n.priority === 'essential' && !canImport(need - available)) available = Math.max(0, remainder - outOfReach);
      const shortfall = Math.max(0, need - available);
      if (n.kind==='kitchen' || n.kind==='workshop') {
        // Lights and refrigeration alone draw less than the machine.
        const running = n.demand >= MACHINE_KW;
        const deficit = need + (running ? 0 : MACHINE_KW * hours) - available;
        const supplied = n.enabled && (deficit <= 1e-9 || canImport(deficit));
        dispatch.set(n, supplied ? (running ? 'running' : 'ready') : 'unpowered');
      }
      // Buy only energy that a load can use; never charge batteries from the grid.
      if (n.enabled && canImport(shortfall)) {
        const cost = shortfall * GRID_POWER.tariff;
        transact(s,-cost,"electricity","Grid electricity");
        sys.grid.imported += shortfall;
        if (s.mode !== 'sandbox') sys.grid.spent += cost;
        sys.grid.importing += hours ? shortfall / hours : 0;
        gridAvailable = Math.max(0, gridAvailable - shortfall);
        remainder += shortfall;
        available += shortfall;
      }
      n.power = n.enabled && available + 1e-9 >= need ? 1 : 0;
      if (n.power) {
        remainder -= need;
        used += need;
        if (cycle) {
          for (const {source,take} of cycle.draws) {
            source.water[0] -= take;
            n.water[0] += take;
          }
          if (cycle.desalinated) {
            // Only the treated water enters village storage. Seawater is external
            // to the freshwater catchment and its river/aquifer balance.
            n.water[0] += cycle.desalinated;
            sys.account.waterReceived += cycle.desalinated;
            sys.account.desalinated = (sys.account.desalinated || 0) + cycle.desalinated;
          }
          if (cycle.river) {
            const added = extractWater(s,"river",cycle.river);
            if(cycle.factor<1){
              const a=sys.account;
              a.treatedRiver=(a.treatedRiver||0)+added;
              // This share of the metered motor load went to treatment.
              const extra=added*(1/cycle.factor-1)*POWER_LOAD[n.kind]*hours/cycle.throughput;
              a.treatmentKWh=(a.treatmentKWh||0)+extra;
            }
            sys.account.waterReceived += added;
            n.water[0] += added;
          }
        }
      }
    }
    remainder = Math.max(0, remainder);
    sys.account.generated += generated;
    sys.account.consumed += used;
    // Charge only surplus energy. Existing stored energy is not repeatedly
    // discounted; the loss occurs once when new energy enters the battery.
    const chargingInput=Math.min(Math.max(0,remainder-stored),Math.max(0,Math.min(capacity-stored,capacity*BATTERY_RATE*hours))/.9);
    const conversionLoss=chargingInput*.1;
    remainder-=conversionLoss;sys.account.storageLosses+=conversionLoss;
    const full = Math.min(capacity, stored + chargingInput * .9);
    let surplus = Math.max(0, remainder - full);
    if (gridConnected && surplus > 0) {
      const sent = Math.min(surplus, GRID_POWER.capacity * hours);
      exportEnergy(sys.grid, sent, hours);
      surplus -= sent;
    }
    sys.account.curtailed += surplus;
    remainder = Math.min(full, remainder);
    for (const n of component) {
      if (n.enabled)
        n.charge = capacity ? (remainder * n.battery) / capacity : 0;
      n.connected = component.length > 1;
    }
  }
  meterGrid(s, sys.grid, dt);
  if (settling) { network.active = network.active.filter(part => !part.quiet); network.settled = true; }
  const catchments = rainfallRate(s)>0 ? rainCatchments(s, defs, waterProcessors) : null;
  for (const n of waterProcessors) {
    if(catchments?.has(n.id))captureRain(s,n,catchments.get(n.id),dt);
    if (n.enabled && n.kind === "wetland") {
      // A full reed bed keeps treating: what it cannot hold seeps away.
      const amount = Math.min(n.water[2], 10 * hours),
        kept = Math.min(amount * 0.85, n.capacity[0] - n.water[0]);
      n.water[2] -= amount;
      n.water[0] += kept;
      sys.account.waterLost += amount - kept;
    }
    if (n.enabled && treatsSewage(n)) {
      const amount = Math.min(n.water[3], SEWAGE_TREATED * hours);
      n.water[3] -= amount;
      sys.account.waterLost += amount;
      if (n.kind === "biodigester") {
        // Gas comes off slowly while the sewage sits in the tanks.
        const digesting = (n.digesting || 0) + amount, digested = digesting * Math.min(1, hours / DIGESTION_HOURS);
        n.digesting = digesting - digested;
        sys.biogas += digested * GAS_PER_LITRE;
      }
    }
  }
  // Count recipients once per link, rather than scanning every link for each
  // node and liquid. Compute all shares before transfers to preserve ordering.
  // A key is the source's id and the liquid's slot (0 to 3) as one number: text keys cost more than the water.
  const counts=new Map(),shares=new Map();
  let covered = network.hasIrrigation ? new Set() : null;
  // A failed perennial cannot recover while waiting for clearing.
  for (const op of s.operations || []) {
    if (!op.done && op.droughtDamage >= 1 && CROP_CARE[op.recipe]) (covered ??= new Set()).add(op.site);
  }
  let troughs;
  for(const l of sys.links){
    const i=liquidIndex(l.kind),to=sys.nodes[l.to];
    if(i<0||!l.enabled||l.work<l.required||!to?.enabled||to.capacity[i]-to.water[i]<=.0001)continue;
    // Fill livestock last, after the potable network has settled. A pen
    // can be stocked between steps without any change to the pipe layout.
    if (i === 0 && isTrough(to)) {
      const pen = emptyPens.get(to);
      if (!pen || pen.stocked) {
        troughs ??= new Map();
        if (!troughs.has(l.from)) troughs.set(l.from, []);
        troughs.get(l.from).push(l.to);
      }
      continue;
    }
    if (i === 0 && covered?.has(to.id)) continue;
    // Leave clean water for other users while the crop has a full tank's
    // worth of supply. The fresh link remains in place for a dry spell.
    if (i === 0 && network.hasIrrigation && availableWater(sys,to) >= to.capacity[0]) {
      covered.add(to.id);
      continue;
    }
    const key=l.from*4+i;counts.set(key,(counts.get(key)||0)+1);
  }
  for(const [key,count] of counts)shares.set(key,sys.nodes[Math.floor(key/4)].water[key&3]/count);
  for (const l of sys.links) {
    if (l.kind === "power" || !l.enabled || l.work < l.required || (l.kind === "fresh" && (covered?.has(l.to) || isTrough(sys.nodes[l.to])))) continue;
    const a = sys.nodes[l.from];
    if (a.enabled && sys.nodes[l.to].enabled) {
      // A river is a manual source. Only a placed pump can extract automatically.
      if(a.kind==='river') continue;
      const share=shares.get(l.from*4+liquidIndex(l.kind));
      if(share){
        const requested=Math.min(PIPE_FLOW*hours,share);
        transferWater(sys,l.from,l.to,l.kind,l.kind==='fresh'?irrigationOffer(s,a,sys.nodes[l.to],requested):requested);
      }
    }
  }
  if (troughs) for (const [from, destinations] of troughs) {
    const source = sys.nodes[from];
    if (!source.enabled || source.kind === 'river') continue;
    const share = Math.min(PIPE_FLOW * hours, troughSurplus(s, source) / destinations.length);
    if (share > 0) for (const to of destinations) transferWater(sys, from, to, 'fresh', share);
  }
  sys.thirst=s.people.some(r=>!isAway(r)&&(r.needs?.hydration??100)<30);
  sys.sanitationBlocked = toilets.some(n => n.enabled) &&
    toilets.every(n => !n.enabled || !toiletOpen(n));
  sys.sun = sun;
}
export function validInfrastructure(s) {
  const sys = s.infrastructure;
  if (!sys) return true;
  if (
    !sys.nodes ||
    !Array.isArray(sys.links) ||
    !sys.account ||
    !Number.isInteger(sys.nextLink) ||
    sys.nextLink < 1 ||
    !Number.isFinite(sys.biogas) ||
    sys.biogas < 0
  )
    return false;
  if (sys.grid && (typeof sys.grid.enabled !== "boolean" || !validGridBill(sys.grid) ||
      [sys.grid.imported, sys.grid.spent, sys.grid.importing].some(v => !Number.isFinite(v) || v < 0))) return false;
  if (sys.grid && (!validOutage(sys.grid) || !validCredits(sys.grid)) || !validPriorities(sys)) return false;
  if (Object.values(sys.account).some((v) => !Number.isFinite(v) || v < 0))
    return false;
  for (const n of Object.values(sys.nodes))
    if (
      ![n.x, n.z, n.charge, n.battery].every(Number.isFinite) ||
      n.charge < 0 ||
      n.charge > n.battery + 1e-6 ||
      (n.digesting !== undefined && !(Number.isFinite(n.digesting) && n.digesting >= 0)) ||
      n.water?.length !== 4 ||
      n.capacity?.length !== 4 ||
      (n.kind === 'calcadao' && (
        !Number.isFinite(n.irrigationReserve) || n.irrigationReserve < 0 || n.irrigationReserve > CALCADAO.capacity ||
        !Number.isFinite(n.irrigationUsed) || n.irrigationUsed < 0 ||
        n.capacity.some((v,i) => v !== CAPACITY.calcadao[i]) ||
        n.water.some((v,i) => v > CAPACITY.calcadao[i])
      )) ||
      n.water.some(
        (v, i) =>
          !Number.isFinite(v) ||
          v < 0 ||
          !Number.isFinite(n.capacity[i]) ||
          v > n.capacity[i] + 1e-6,
      )
    )
      return false;
  const ids = new Set();
  for (const l of sys.links) {
    if (
      !sys.nodes[l.from] ||
      !sys.nodes[l.to] ||
      ids.has(l.id) ||
      !["power", ...LIQUIDS].includes(l.kind) ||
      !Number.isFinite(l.work) ||
      !Number.isFinite(l.required) ||
      l.work < 0 ||
      l.required <= 0 ||
      l.work > l.required ||
      l.id >= sys.nextLink
    )
      return false;
    ids.add(l.id);
  }
  return true;
}
