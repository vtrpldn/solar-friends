import {hasPowerService, POWER_LOAD, siteCapacity} from './infrastructure.js';
import {nodeIndex} from './wild-land.js';
import {withdraw} from './stores.js';
import {transact} from './finances.js';
import {buildingMoney} from './procurement-budget.js';
import {reserveSupplier, supplierError} from './supplier-stock.js';
import {deliveryFare} from './physical-trade.js';
import {tripEstimate, LABOURER_RATE} from './economy-reference.js';
import {DAY, HOUR, calendar} from './weather.js';

// One grid cell is 2 m on a side.
const CELL = 2;

// Cables and pipes. A finished building joins whatever is close enough at no charge: one overhead
// cable span, or one roll of buried polyethylene pipe. Anything farther stands on its own until the
// player lays a line, puts generation or a tank nearby, or leaves residents to carry water.
// Buildings pass the service along, so a row of houses needs one line, not one each.
export const REACH = Object.freeze({power: 30 / CELL, pipe: 60 / CELL}); // grid cells
export const LINE_KINDS = Object.freeze({
  power: {name: 'cable', material: 'electrical', hours: 8},
  pipe: {name: 'pipe', material: 'plumbing', hours: 5},
});
// One supply pack covers 8 m. `hours` above is the person-hours to bury it by hand: SINAPI allows
// 3.96 h to dig and 0.79 h to refill a cubic metre, for a trench 30 cm wide, 70 cm deep for cable
// and 40 cm for pipe.
const CELLS_PER_PART = 4;
// Two hired labourers instead of residents. They need a day's notice and keep working hours.
const CREW = Object.freeze({people: 2, from: 8, until: 16, notice: DAY});
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const metres = cells => Math.round(cells * CELL);

const piped = n => n.id >= 0 && n.capacity.some(c => c > 0);
export const usesLine = (sys, n, kind) => kind === 'power' ? hasPowerService(sys, n) : piped(n);
const installed = l => l.work >= l.required;
export const linesKey = sys => (sys.lines || []).filter(installed).map(l => l.id).join();

// Ends are remembered as places. If a building goes, the line serves whatever stands nearest.
function anchor(sys, sites, line, end) {
  const spot = line[end], own = sys.nodes[line[end === 'a' ? 'from' : 'to']], near = n => distance(n, spot) <= REACH[line.kind];
  if (own && sites.includes(own) && near(own)) return own;
  let best;
  for (const n of sites) if (near(n) && (!best || distance(n, spot) < distance(best, spot))) best = n;
  return best;
}

// Groups of sites within reach of each other, joined by installed lines.
export function utilityGroups(sys, kind, index = nodeIndex(sys), extra = []) {
  const sites = [...index.live.filter(n => usesLine(sys, n, kind)), ...extra], parent = new Map(sites.map(n => [n, n]));
  const root = n => {
    while (parent.get(n) !== n) { parent.set(n, parent.get(parent.get(n))); n = parent.get(n); }
    return n;
  };
  for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++)
    if (distance(sites[i], sites[j]) <= REACH[kind]) parent.set(root(sites[j]), root(sites[i]));
  const spans = [];
  for (const line of sys.lines || []) {
    if (line.kind !== kind || !installed(line)) continue;
    const a = anchor(sys, sites, line, 'a'), b = anchor(sys, sites, line, 'b');
    if (!a || !b || a === b) continue;
    spans.push([a, b]);
    parent.set(root(b), root(a));
  }
  const same = (a, b) => parent.has(a) && parent.has(b) && root(a) === root(b);
  // Whether a direct cable can run between two sites, rather than through others.
  const direct = (a, b) => distance(a, b) <= REACH[kind] || spans.some(([p, q]) => p === a && q === b || p === b && q === a);
  return {sites, same, direct};
}

function closestPair(from, to) {
  let best;
  for (const a of from) for (const b of to) {
    const cells = distance(a, b);
    if (!best || cells < best.cells) best = {from: a, to: b, cells};
  }
  return best;
}

// Villages saved before lines existed were connected at any distance. They keep every connection.
export function ensureLines(sys, index) {
  if (sys.lines) return;
  sys.lines = [];
  for (const kind of Object.keys(LINE_KINDS)) for (;;) {
    const {sites, same} = utilityGroups(sys, kind, index), home = sites[0];
    const near = sites.filter(n => same(n, home)), away = sites.filter(n => !same(n, home));
    if (!away.length) break;
    sys.lines.push(newLine(sys, kind, closestPair(near, away), true));
  }
}

function newLine(sys, kind, {from, to, cells}, done = false) {
  const required = partsFor(cells) * LINE_KINDS[kind].hours * HOUR;
  return {id: sys.nextLink++, kind, from: from.id, to: to.id, a: {x: from.x, z: from.z}, b: {x: to.x, z: to.z}, work: done ? required : 0, required};
}
const partsFor = cells => Math.max(1, Math.ceil(cells / CELLS_PER_PART));

// Supplies come from the stores first. The rest is bought and dropped off by the supplier truck.
export function lineQuote(s, kind, cells, materials, crew = false) {
  const id = LINE_KINDS[kind].material, item = materials[id], parts = partsFor(cells), hours = parts * LINE_KINDS[kind].hours;
  if (s.mode === 'sandbox') return {id, parts, own: parts, buy: 0, cost: 0, wages: 0, hours, error: ''};
  const own = Math.min(parts, Math.floor(s.materials[id] || 0)), short = parts - own;
  const buy = Math.ceil(short / item.quantity) * item.quantity;
  const goods = buy / item.quantity * item.price, fare = buy ? deliveryFare(s, [{items: {[id]: buy}}]) : 0;
  const wages = crew ? Math.round(hours * LABOURER_RATE * 100) / 100 : 0;
  const cost = Math.round((goods + fare + wages) * 100) / 100;
  const error = buy && supplierError(s, {[id]: buy}, materials) ||
    (cost > buildingMoney(s) ? crew ? 'Not enough available money for the crew and supplies.' : 'Not enough available money for the missing supplies.' : '');
  return {id, parts, own, buy, goods, fare, wages, cost, hours, error};
}

// The line that would join this building to the nearest other group, or null when it needs none.
export function lineOffer(s, id, kind) {
  const sys = s.infrastructure, node = sys?.nodes[id];
  if (!node || !sys.lines || !usesLine(sys, node, kind)) return null;
  const {sites, same} = utilityGroups(sys, kind), camp = sys.nodes[0];
  if (id === 0 || same(node, camp)) return null;
  const own = sites.filter(n => same(n, node)), others = sites.filter(n => !same(n, node));
  const pair = closestPair(own, others);
  if (!pair) return null;
  const pending = sys.lines.find(l => l.kind === kind && !installed(l) &&
    [['from', 'to'], ['to', 'from']].some(([a, b]) => own.some(n => n.id === l[a]) && others.some(n => n.id === l[b])));
  return {...pair, kind, pending, alone: own.length === 1};
}

import {gate} from './commons.js';
export function layLine(s, id, kind, materials, changeMaterial, crew = false) {
  if (s.stage !== 'playing') return 'Choose a camp first.';
  if (!Object.hasOwn(LINE_KINDS, kind)) return 'Unknown connection type.';
  const offer = lineOffer(s, id, kind);
  if (!offer) return 'This building is already connected.';
  if (offer.pending) return 'This line is already planned.';
  const quote = lineQuote(s, kind, offer.cells, materials, crew), sys = s.infrastructure;
  if (quote.error) return quote.error;
  const pending=gate(s,'line',[id,kind,!!crew],kind==='pipe'?['land','water','spending']:['land','spending'],
    'Lay '+kind+' to #'+id+(crew?' with hired crew':' with residents')+' · R$'+quote.cost.toFixed(2),quote.cost);
  if(pending)return pending;
  if (quote.buy) {
    if (!reserveSupplier(s, {[quote.id]: quote.buy}, materials)) return 'The supplier is out of stock today.';
    transact(s, -quote.goods, 'construction', 'Supplies for a ' + LINE_KINDS[kind].name);
    transact(s, -quote.fare, 'freight', 'Supplier delivery freight');
    // Packs are sold whole. The spare ones go to the stores.
    const spare = quote.buy - (quote.parts - quote.own);
    if (spare) changeMaterial(s, quote.id, spare);
  }
  if (s.mode !== 'sandbox' && quote.own) changeMaterial(s, quote.id, -quote.own);
  if (quote.wages) transact(s, -quote.wages, 'construction', 'Hired crew for a ' + LINE_KINDS[kind].name);
  const line = newLine(sys, kind, offer);
  if (quote.buy) line.arrives = s.time + (360 + tripEstimate(s.worldSettings?.town).minutes) / 60 * HOUR;
  if (crew) {
    line.crew = true;
    line.arrives = Math.max(line.arrives || 0, s.time + CREW.notice);
  }
  sys.lines.push(line);
  return '';
}
// Hired crews dig during the day. Returns the lines they finished.
export function crewStep(s, dt) {
  const lines = s.infrastructure?.lines?.filter(l => l.crew && !installed(l) && !(l.arrives > s.time));
  if (!lines?.length) return [];
  const {hour} = calendar(s.time);
  if (hour < CREW.from || hour >= CREW.until) return [];
  return lines.filter(l => {
    l.work = Math.min(l.required, l.work + CREW.people * dt);
    return installed(l);
  });
}

// Lines waiting for a resident, in the shape the installation job uses.
export const linesToInstall = s => (s.infrastructure.lines || []).filter(l => !installed(l) && !l.crew &&
  !(l.arrives > s.time) && s.infrastructure.nodes[l.from]);
export const findInstallation = (sys, id) => sys.links.find(l => l.id === id) || sys.lines?.find(l => l.id === id);
// A planned line whose buildings both went away has nobody to serve.
export function pruneLines(sys) {
  if (!sys.lines?.some(l => !installed(l) && !sys.nodes[l.from])) return;
  for (const l of sys.lines) if (!installed(l) && !sys.nodes[l.from] && sys.nodes[l.to]) [l.from, l.to, l.a, l.b] = [l.to, l.from, l.b, l.a];
  sys.lines = sys.lines.filter(l => installed(l) || sys.nodes[l.from]);
}

// While placing a building: what connecting it here would take.
export function placementLines(s, kind, spot, ignore = null) {
  const sys = s.infrastructure;
  if (!sys?.lines) return [];
  const needs = [];
  const power = !!POWER_LOAD[kind] || ['solar_farm', 'hydro', 'supply-6'].includes(kind);
  if (power) needs.push('power');
  if (siteCapacity(kind).some(Boolean)) needs.push('pipe');
  return needs.flatMap(line => {
    let near = Infinity;
    for (const n of nodeIndex(sys).live) if (n.id !== ignore && usesLine(sys, n, line)) near = Math.min(near, distance(n, spot));
    return Number.isFinite(near) && near > REACH[line] ? [{kind: line, cells: near}] : [];
  });
}

export function validLines(s) {
  const lines = s.infrastructure?.lines;
  if (lines === undefined) return true;
  const spot = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
  const ids = new Set(s.infrastructure.links.map(l => l.id));
  return Array.isArray(lines) && lines.length <= 4096 && lines.every(l => {
    if (!l || !Object.hasOwn(LINE_KINDS, l.kind) || !Number.isInteger(l.id) || l.id < 1 || l.id >= s.infrastructure.nextLink || ids.has(l.id)) return false;
    ids.add(l.id);
    return Number.isInteger(l.from) && Number.isInteger(l.to) && spot(l.a) && spot(l.b) &&
      Number.isFinite(l.required) && l.required > 0 && Number.isFinite(l.work) && l.work >= 0 && l.work <= l.required &&
      (l.crew === undefined || l.crew === true) &&
      (l.arrives === undefined || Number.isFinite(l.arrives) && l.arrives >= 0);
  });
}
