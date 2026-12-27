// The route search takes shortcuts that a saved game cannot show: it skips neighbours already
// reached for less, finds roads by the cell they lie in, remembers a closed pocket from both ends,
// keeps half steps out of gaps too narrow for shoulders, floods from the stores only, and puts
// off the search for a site that a straight line already says is too far. None of them may change
// an answer. Every question here is put to two copies of a village, with the shortcuts on and off
// (wild-land.js), and the answers must be the same.
import assert from 'node:assert/strict';
import {PROJECTS, PROCESSES, createWeekend, chooseCamp, campPlacementError, enableFastNavigation, footprint, placementError, queueProduction, requiredLoads, residentWorkPlan, restore, route, save, tick} from '../web/v02/weekend/simulation.js';
import {setWildShortcuts} from '../web/v02/weekend/wild-land.js';
import {accessGeometry} from '../web/v02/weekend/building-access.js';
import {footfallSquare} from '../web/v02/weekend/footfall.js';
import {CELL_MIN, CELL_MAX} from '../web/v02/weekend/map-size.js';
import {village} from './fixtures.mjs';

// The same questions every run.
function dice(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const built = (s, key, x, z, rotation = 0) => {
  const p = {id: s.nextId++, key, x, z, rotation, work: PROJECTS[key].work, delivered: requiredLoads(key)};
  s.projects.push(p);
  return p;
};
const workSpots = (s) => s.projects.filter(p => PROJECTS[p.key].kind !== 'wild-tree' && !p.felled)
  .flatMap(p => accessGeometry(p, PROJECTS[p.key], footprint(p)).work.map(({x, z}) => ({x, z})));
// A ring round a place, closed or with one piece left out. Woodpiles fill their squares and shut
// it; barrels are narrower, and leave gaps that only some steps fit through.
function ring(s, cx, cz, radius, gap = -1, key = 'woodpile') {
  let i = 0;
  for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++)
    if (Math.max(Math.abs(dx), Math.abs(dz)) === radius && i++ !== gap) built(s, key, cx + dx, cz + dz);
}
// Two copies of one village; the first is asked with the shortcuts on, the second with them off.
function twins(s) {
  const text = save(s);
  return [0, 1].map(() => { const copy = restore(text); assert.ok(copy, 'the village saves and loads'); enableFastNavigation(copy); return copy; });
}
const answer = (path) => path ? JSON.stringify(path.map(({x, z}) => [x, z])) : 'none';
// `from` names the stores, a resident or a point, so that each copy is asked about its own.
const whence = (s, from) => from === 'stores' ? s.stock : typeof from === 'number' ? s.people[from] : from;
function ask(s, on, questions) {
  setWildShortcuts(on);
  try { return questions.map(([from, to, reachOnly]) => answer(route(s, whence(s, from), to, reachOnly))); }
  finally { setWildShortcuts(true); }
}
function sameAnswers(name, s, questions) {
  const [a, b] = twins(s), on = ask(a, true, questions), off = ask(b, false, questions);
  questions.forEach(([from, to, reachOnly], i) => assert.equal(on[i], off[i],
    `${name}: the way from ${JSON.stringify(whence(a, from).x + ',' + whence(a, from).z)} to ${to.x},${to.z}${reachOnly ? ' (can it be reached?)' : ''} changes with the shortcuts`));
  return {found: on.filter(path => path !== 'none').length, asked: on.length};
}
// Whole cells and half cells around the given places, the stores, residents and every work spot.
function questionsAround(s, centres, count, seed, reach = 12) {
  const rnd = dice(seed), spots = workSpots(s), out = [];
  const point = () => {
    const c = centres[Math.floor(rnd() * centres.length)], half = rnd() < .5 ? 2 : 1;
    return {x: Math.round((c.x + (rnd() * 2 - 1) * reach) * half) / half, z: Math.round((c.z + (rnd() * 2 - 1) * reach) * half) / half};
  };
  for (let i = 0; i < count; i++) {
    const kind = rnd(), from = kind < .2 ? 'stores' : kind < .45 ? Math.floor(rnd() * s.people.length) : point();
    const to = spots.length && rnd() < .3 ? spots[Math.floor(rnd() * spots.length)] : point();
    out.push([from, to, rnd() < .2]);
  }
  return out;
}

const totals = {asked: 0, found: 0};
const tally = ({asked, found}) => { totals.asked += asked; totals.found += found; return {asked, found}; };

// The camp: tents and stores stand close together, and half steps thread between them.
{
  const {s} = village();
  tally(sameAnswers('camp', s, questionsAround(s, [s.stock, ...s.people], 500, 11, 7)));
}
// A camp of the player's own choosing, with the gear still to be carried over.
{
  const s = createWeekend(42);
  let pitched = false;
  for (let x = 36; x < 60 && !pitched; x += 2) for (let z = -8; z < 20 && !pitched; z += 2)
    if (!campPlacementError(s, x, z, 0)) pitched = chooseCamp(s, {x, z, rotation: 0}, {unpack: true});
  assert.ok(pitched, 'a place for the camp');
  for (let i = 0; i < 300; i++) tick(s, .1);
  tally(sameAnswers('own camp', s, questionsAround(s, [s.stock, ...s.people, ...(s.gear || []).filter(g => g.site).map(g => g.site)], 400, 12, 8)));
}
// Paving, buildings and pockets: a paved cross through the village, a yard shut right round, one
// with a gap, a yard round a resident, and sheds to walk round.
{
  const {s} = village();
  const {x, z} = s.stock;
  for (let i = -14; i <= 14; i++) {
    if (!placementError(s, 'road', x + i, z + 6)) built(s, 'road', x + i, z + 6);
    if (i && !placementError(s, 'road', x + 5, z + 6 + i)) built(s, 'road', x + 5, z + 6 + i);
  }
  const roads = s.projects.length;
  assert.ok(roads > 30, 'room for a paved cross');
  ring(s, x - 8, z + 12, 2);
  ring(s, x + 12, z + 13, 2, 5);
  ring(s, x + 14, z - 2, 2, -1, 'rain-barrel');
  const shut = s.people[0];
  ring(s, Math.round(shut.x), Math.round(shut.z), 2);
  for (const [dx, dz] of [[-12, -6], [9, -8], [-4, 16]]) if (!placementError(s, 'shed', x + dx, z + dz)) built(s, 'shed', x + dx, z + dz);
  // A yard that is shut: nobody gets out or in, and once that is known a walk inside it is still
  // a walk. Asked in this order, so that the pocket is remembered from each end first.
  const yard = {x: x - 8, z: z + 12}, inside = (dx, dz) => ({x: yard.x + dx, z: yard.z + dz}), outside = {x: x - 2, z: z + 3};
  const pockets = [[inside(0, 0), outside], [inside(0, 0), inside(1, 1)], [inside(-1, 0), inside(1, -1)], [outside, inside(1, 0)], [inside(1, 0), inside(-1, -1)],
    [0, outside], [0, {x: Math.round(shut.x) + 1, z: Math.round(shut.z)}], [0, {x: Math.round(shut.x) - 1, z: Math.round(shut.z) + 1}],
    [inside(.5, 0), outside], [inside(.5, 0), inside(-.5, .5)], [outside, inside(0, .5)], [inside(0, .5), inside(.5, -.5)]].map(([from, to]) => [from, to, false]);
  const shutIn = tally(sameAnswers('shut yards', s, [...pockets, ...pockets.map(([from, to]) => [from, to, true])]));
  assert.ok(shutIn.found >= 6 && shutIn.found < shutIn.asked, `a walk inside a shut yard is found, and none out of it (${shutIn.found} of ${shutIn.asked})`);
  const centres = [s.stock, ...s.people, yard, {x: x + 12, z: z + 13}, {x: x + 14, z: z - 2}, {x: x + 5, z: z + 6}];
  const {found, asked} = tally(sameAnswers('paved village', s, questionsAround(s, centres, 900, 13, 10)));
  assert.ok(found > asked * .2 && found < asked * .95, `some places can be reached and some cannot (${found} of ${asked})`);
  // Long walks, which the paving bends: from one end of the map's middle to the other.
  const rnd = dice(14), far = [];
  for (let i = 0; i < 60; i++) far.push([{x: x - 20 + Math.floor(rnd() * 8), z: z + Math.floor(rnd() * 24)}, {x: x + 14 + Math.floor(rnd() * 10), z: z + Math.floor(rnd() * 24)}, false]);
  tally(sameAnswers('across the paving', s, far));
}

// A site too far away. With the shortcuts on, the planners do not search for the way there: a
// straight line already says "too far". The search is made when somebody first needs the way, and
// goes by the tracks there were when the planners asked, as the search they used to make did.
{
  const far = () => {
    const {s} = village({zero: true, materials: {wood: 40}});
    s.wood = 40;
    let site = null, second = null;
    for (let z = CELL_MAX - 12; z > s.stock.z + 62 && !second; z -= 2) for (let x = s.stock.x - 10; x <= s.stock.x + 10 && !second; x += 2) {
      if (placementError(s, 'workshop', x, z)) continue;
      if (!site) site = built(s, 'workshop', x, z);
      // A second one for later, well clear of the first.
      else if (Math.abs(x - site.x) > 7 || Math.abs(z - site.z) > 6) second = {x, z};
    }
    assert.ok(site && second, 'room for two workshops far from the stores');
    return {s, site, second};
  };
  const {s: first, site, second} = far();
  const [a, b] = twins(first), copies = [[a, true], [b, false]];
  const place = (s) => s.projects.find(p => p.id === site.id);
  const spot = accessGeometry(site, PROJECTS[site.key], footprint(site)).work;
  assert.equal(spot.length, 1, 'a workshop has one place to work');
  const to = {x: spot[0].x, z: spot[0].z};
  // The planners weigh the workshop up while the village runs, and again when asked.
  for (const [s, on] of copies) {
    setWildShortcuts(on);
    try {
      for (let i = 0; i < 200; i++) tick(s, .1);
      assert.match(residentWorkPlan(s, place(s)).reason || '', /^Too far/, 'the workshop is too far to start work at unasked');
    } finally { setWildShortcuts(true); }
  }
  assert.equal(save(a), save(b), 'weighing a far site up leaves the same village with the shortcuts on and off');
  // Then feet wear a track that a search made now would follow.
  const wear = (s, to, aside = -6) => {
    s.footfall ??= {day: 0, squares: {}};
    const from = s.stock, corner = {x: from.x + aside, z: to.z};
    for (const [p, q] of [[from, {x: corner.x, z: from.z}], [{x: corner.x, z: from.z}, corner], [corner, to]]) {
      const steps = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) * 4);
      for (let i = 0; i <= steps; i++) {
        const square = footfallSquare(p.x + (q.x - p.x) * i / steps, p.z + (q.z - p.z) * i / steps);
        if (square >= 0) s.footfall.squares[square] = (s.footfall.squares[square] || 0) + 400;
      }
    }
  };
  for (const [s] of copies) wear(s, to);
  // Everywhere a resident may stand to pick up beside the stores.
  const besideStores = (to) => [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [-2, 0], [2, 0], [0, 0]].map(([dx, dz]) => [{x: a.stock.x + dx, z: a.stock.z + dz}, to, false]);
  // Asks both copies, and a third loaded afresh: with nothing remembered, that one's search is made only now.
  const weighed = (to, what) => {
    const beside = besideStores(to), today = ask(restore(save(a)), false, beside), on = ask(a, true, beside), off = ask(b, false, beside);
    beside.forEach(([from], i) => assert.equal(on[i], off[i], `the way from ${from.x},${from.z} to ${what} changes when its search is put off`));
    const old = on.filter((path, i) => path !== today[i]).length;
    assert.ok(old > 0, `the walk to ${what} that the planners weighed up goes by the tracks of that time, not the new ones`);
    assert.ok(old < beside.length, `a walk to ${what} that nobody weighed up goes by the tracks of today`);
    totals.asked += beside.length;
  };
  weighed(to, 'the far workshop');
  // A second workshop is built once those tracks are there, and weighed up while the village runs:
  // its walk goes by them, though not by what is worn after that.
  const next = copies.map(([s, on]) => {
    const p = built(s, 'workshop', second.x, second.z);
    setWildShortcuts(on);
    try { for (let i = 0; i < 150; i++) tick(s, .1); } finally { setWildShortcuts(true); }
    return p;
  });
  assert.equal(next[0].id, next[1].id);
  assert.equal(save(a), save(b), 'weighing a second far site up leaves the same village with the shortcuts on and off');
  const [there] = accessGeometry(next[0], PROJECTS.workshop, footprint(next[0])).work;
  for (const [s] of copies) wear(s, there, 7);
  weighed({x: there.x, z: there.z}, 'the second far workshop');
  // And the village plays on the same when work is ordered there.
  const recipe = Object.keys(PROCESSES).find(id => PROCESSES[id].kind === PROJECTS[site.key].kind && !PROCESSES[id].craft && !PROCESSES[id].installation);
  for (const [s, on] of copies) {
    setWildShortcuts(on);
    try {
      s.materials.wood = 40;
      queueProduction(s, site.id, recipe);
      for (let i = 0; i < 1500; i++) tick(s, .1);
    } finally { setWildShortcuts(true); }
  }
  assert.equal(save(a), save(b), 'ordering work at a far site plays out the same with the shortcuts on and off');
}
console.log(`PASS ${totals.asked} ways asked for with the route search's shortcuts on and off give the same answers (${totals.found} found), round the camp, through paving and pockets, and to a site too far away whose search is put off.`);
