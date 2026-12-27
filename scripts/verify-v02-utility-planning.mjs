// Power cuts, export credits, priorities, cables and pipes, and wear that matters.
import assert from 'node:assert/strict';
import {village, advance, DAY, HOUR} from './fixtures.mjs';
import {calendar} from '../web/v02/weekend/weather.js';
import {PROJECTS, enableFastNavigation, layLine, restore, save} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {GRID_POWER, infrastructureStep, validInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {cutGrid, gridDown, outageStep, plannedFault, OUTAGES} from '../web/v02/weekend/grid-outages.js';
import {setPriority, setReserve} from '../web/v02/weekend/power-priority.js';
import {CREDIT_VALUE, SHARED_CREDIT_PRICE, GRID_TARIFF} from '../web/v02/weekend/economy-reference.js';
import {crewStep, lineOffer, REACH} from '../web/v02/weekend/utility-lines.js';
import {upkeep, upkeepStep, serviceFactor, serviceParts, setServiceRule} from '../web/v02/weekend/asset-upkeep.js';
import {leakRest, leakStoredFood} from '../web/v02/weekend/wear-effects.js';
import {ensureFoodStorage} from '../web/v02/weekend/food-storage.js';

const near = (a, b, why) => assert(Math.abs(a - b) < 1e-6, `${why || ''} ${a} versus ${b}`);
const NIGHT = 13 * HOUR; // 22:00
const spot = s => ({x: s.stock.x, z: s.stock.z});

// Ordinary cuts are rare, short, repeatable, and never in the opening days.
{
  let cuts = 0, hours = 0;
  for (let seed = 0; seed < 40; seed++) for (let day = 0; day < 365; day++) {
    const fault = plannedFault({landSeed: seed}, day, day % 3 === 0);
    if (fault) { cuts++; hours += fault.hours; }
  }
  assert(cuts / 40 > 3.5 && cuts / 40 < 6.5, 'about five cuts a year: ' + cuts / 40);
  assert(hours / cuts > 1 && hours / cuts < 2.5, 'about two hours each: ' + hours / cuts);
  const {s} = village({buildings: ['square']});
  const seen = [];
  for (; s.time < 200 * DAY; s.time += HOUR / 2) if (outageStep(s) === 'cut') seen.push(s.time);
  assert(seen.length && seen[0] >= OUTAGES.firstDay * DAY);
  delete s.infrastructure.grid.cut;
  s.time = 9 * DAY;
  const storm = severity => {
    let cut = 0;
    for (let seed = 0; seed < 60; seed++) {
      delete s.infrastructure.grid.cut;
      delete s.infrastructure.grid.stormSeen;
      s.landSeed = seed;
      s.storms = {version: 1, last: 9, history: [], active: {day: 9, start: s.time, end: s.time + 6 * HOUR, severity, choice: null}};
      if (outageStep(s) === 'cut') cut++;
    }
    return cut;
  };
  assert.equal(storm(.4), 0, 'strong winds alone leave the line standing');
  assert(storm(.7) > 15 && storm(.7) < 45, 'a storm brings it down about half the time');
  assert.equal(storm(1), 60, 'the worst always do');
  for (let seed = 0; !gridDown(s); seed++) { s.landSeed = seed; delete s.infrastructure.grid.stormSeen; outageStep(s); }
  assert.equal(s.infrastructure.grid.cut.cause, 'storm');
  assert(restore(save(s)), 'a cut survives saving');
  s.time += 13 * HOUR;
  assert.equal(outageStep(s), 'restored');
  assert(!gridDown(s));
}

// During a cut, batteries carry the village; the reserve is only for essentials.
{
  const {s, sys, sites: [lamp, pavilion, bank]} = village({time: NIGHT, buildings: ['streetlight', 'square', 'supply-6']});
  autoConnectUtilities(s, PROJECTS);
  const run = (hours = 1) => infrastructureStep(s, PROJECTS, hours * HOUR, sys);
  const [light, square, battery] = [lamp, pavilion, bank].map(p => sys.nodes[p.id]);
  battery.charge = 2;
  assert(setReserve(sys, .5));
  run();
  assert.equal(battery.charge, 2, 'the reserve stays full while the grid can help');
  assert(sys.grid.importing > 0);
  assert(cutGrid(s, 5));
  assert(setPriority(sys, light.id, 'essential'));
  run();
  assert.equal(sys.grid.importing, 0);
  assert.equal(light.power, 1);
  assert.equal(square.power, 0, 'ordinary loads leave the reserve alone');
  near(battery.charge, 2 - .015);
  battery.charge = 3;
  run();
  assert.equal(square.power, 1, 'energy above the reserve is free to use');
  setPriority(sys, square.id, 'spare');
  run();
  assert.equal(square.power, 0, 'spare loads never drain batteries');
  delete sys.grid.cut;
  run();
  assert.equal(square.power, 1, 'spare loads may use the grid');
  assert(validInfrastructure(s) && restore(save(s)));
  square.priority = 'first';
  assert(!validInfrastructure(s));
}

// Batteries charge and discharge at half their capacity an hour.
{
  const {s, sys, sites: [farm]} = village({time: 3 * HOUR, buildings: ['solar_farm']});
  autoConnectUtilities(s, PROJECTS);
  s.infrastructure.grid.enabled = false;
  const node = sys.nodes[farm.id];
  node.charge = 0;
  infrastructureStep(s, PROJECTS, HOUR / 4, sys);
  assert(node.charge <= node.battery / 8 + 1e-9, 'a quarter hour fills at most an eighth');
  assert(node.charge > 0);
}

// Exports become credits, then money off imports or income from neighbours.
{
  const month = GRID_POWER.cycleDays * DAY;
  const {s, sys, sites: [farm]} = village({time: 3 * HOUR, money: 1000, buildings: ['solar_farm']});
  autoConnectUtilities(s, PROJECTS);
  sys.nodes[farm.id].charge = 4;
  infrastructureStep(s, PROJECTS, HOUR, sys);
  assert(sys.grid.credits > 3 && sys.grid.exporting > 3);
  assert.equal(sys.account.curtailed, 0);
  cutGrid(s, 1);
  infrastructureStep(s, PROJECTS, HOUR / 2, sys);
  assert(sys.account.curtailed > 0, 'nothing is exported into a dead line');
  delete sys.grid.cut;
  assert(SHARED_CREDIT_PRICE < CREDIT_VALUE && CREDIT_VALUE < GRID_TARIFF);
  sys.nodes[farm.id].enabled = false;
  const settle = (credits, imported, share) => {
    Object.assign(sys.grid, {credits, imported, shareCredits: share});
    sys.grid.bill = {elapsed: month - 1, connected: month - 1, imported, carry: 0, unpaid: 0};
    s.money = 1000; s.finances = undefined;
    infrastructureStep(s, PROJECTS, 1, sys);
    return Math.round((s.money - 1000) * 100) / 100;
  };
  assert.equal(settle(50, 40, false), Math.round(10 * CREDIT_VALUE * 100) / 100, 'credits only offset imports above the minimum');
  assert.equal(sys.grid.credits, 40);
  assert.equal(settle(50, 40, true), Math.round((10 * CREDIT_VALUE + 40 * SHARED_CREDIT_PRICE) * 100) / 100);
  assert.equal(sys.grid.credits, 0);
  assert(restore(save(s)));
}

// Distant buildings need a line. Old villages keep what they had.
{
  const {s, sys} = village({money: 5000});
  autoConnectUtilities(s, PROJECTS);
  assert.deepEqual(sys?.lines ?? s.infrastructure.lines, [], 'a new camp starts without lines');
  const at = spot(s), add = (key, x, z) => {
    const p = {id: s.nextId++, key, x, z, work: PROJECTS[key].work, delivered: 0};
    s.projects.push(p);
    return p;
  };
  // Look south of the camp for open ground a resident can walk to.
  const close = add('streetlight', at.x, at.z + REACH.power - 1), far = add('streetlight', at.x, at.z + 2 * REACH.power + 6);
  const step = () => { autoConnectUtilities(s, PROJECTS); return s.infrastructure; };
  const linked = id => step().links.some(l => l.kind === 'power' && [l.from, l.to].includes(id));
  assert(linked(close.id));
  assert(!linked(far.id));
  const offer = lineOffer(s, far.id, 'power');
  assert.equal(offer.to.id, close.id, 'the line starts from the nearest connected building');
  const money = s.money, stock = s.materials.electrical || 0;
  assert.equal(layLine(s, far.id, 'power'), '');
  assert(s.money < money || s.materials.electrical < stock, 'supplies are paid for');
  assert.match(layLine(s, far.id, 'power'), /already planned/);
  assert(!linked(far.id), 'nothing flows before a resident installs it');
  const loaded = restore(save(s));
  assert(loaded, 'a planned line survives saving');
  enableFastNavigation(loaded);
  const early = structuredClone(loaded.infrastructure.lines[0]);
  assert(early.required / HOUR >= 30, 'thirty metres of trench is days of digging');
  advance(loaded, {seconds: 20 * DAY, until: () => loaded.infrastructure.lines[0].work >= loaded.infrastructure.lines[0].required});
  assert(loaded.infrastructure.lines[0].work >= loaded.infrastructure.lines[0].required, 'residents install the line');
  autoConnectUtilities(loaded, PROJECTS);
  assert(loaded.infrastructure.links.some(l => l.kind === 'power' && [l.from, l.to].includes(far.id)));
  assert.equal(lineOffer(loaded, far.id, 'power'), null);

  // A hired crew works only in the daytime, and nobody in the village has to dig.
  const hired = structuredClone(s);
  hired.infrastructure.lines = [];
  hired.money = 9000;
  autoConnectUtilities(hired, PROJECTS);
  assert.equal(layLine(hired, far.id, 'power', true), '');
  assert(hired.money < 9000 - 900, 'wages are paid when booking');
  const crew = hired.infrastructure.lines[0];
  assert(crew.crew && crew.arrives >= hired.time + DAY);
  assert(restore(save(hired)));
  hired.time = crew.arrives;
  while (Math.floor(calendar(hired.time).hour) !== 22) hired.time += HOUR;
  assert.deepEqual(crewStep(hired, HOUR), []);
  assert.equal(crew.work, 0, 'nobody digs at night');
  while (Math.floor(calendar(hired.time).hour) !== 9) hired.time += HOUR;
  crewStep(hired, HOUR);
  near(crew.work, 2 * HOUR);

  // Taking the middle lamp away leaves the line without its near end.
  delete s.infrastructure.lines;
  assert(linked(far.id), 'a save from before lines keeps its long connections');
  const bad = structuredClone(s);
  bad.infrastructure.lines[0].required = -1;
  assert.equal(restore(save(bad)), null);
}
{
  const {s, sys} = village({buildings: [{key: 'well', x: 32, z: 20}]});
  autoConnectUtilities(s, PROJECTS);
  const tank = {id: s.nextId++, key: 'water', x: 32, z: 20 + REACH.pipe + 5, work: PROJECTS.water.work, delivered: 0};
  s.projects.push(tank);
  autoConnectUtilities(s, PROJECTS);
  sys.nodes[s.projects.find(p => p.key === 'well').id].water[0] = 500;
  autoConnectUtilities(s, PROJECTS);
  assert(!sys.links.some(l => l.kind === 'fresh' && l.to === tank.id), 'water needs a pipe beyond 60 m');
  assert(lineOffer(s, tank.id, 'pipe'));
}

// Wear lowers output, neglect costs an overhaul, and the player picks when to service.
{
  assert.equal(serviceFactor({condition: 100}), 1);
  near(serviceFactor({condition: 70}), .9);
  assert(serviceFactor({condition: 40}) < .7);
  assert.equal(serviceFactor({condition: 10}), 0, 'it breaks down');
  assert(serviceFactor({condition: 0}, 'solar_farm') > .5, 'dirty panels still work');
  const {s, sites: [pump, shop]} = village({buildings: ['groundwater-well', 'workshop']});
  Object.assign(shop, {condition: 80});
  upkeepStep(s, PROJECTS, .1);
  assert(!s.upkeep.jobs.length);
  assert(setServiceRule(s, shop, 85));
  upkeepStep(s, PROJECTS, .1);
  assert.equal(s.upkeep.jobs[0].target, shop.id);
  assert(setServiceRule(s, null, 45));
  pump.condition = 60;
  upkeepStep(s, PROJECTS, .1);
  assert.equal(s.upkeep.jobs.length, 1, 'the village rule waits');
  pump.condition = 30;
  upkeepStep(s, PROJECTS, .1);
  const job = s.upkeep.jobs.find(j => j.target === pump.id);
  assert.deepEqual(serviceParts(job), {tools: 1, hardware: 2, plumbing: 1});
  assert(restore(save(s)));
  assert(!setServiceRule(s, shop, 12));
  upkeep(s).serviceAt = 12;
  assert.equal(restore(save(s)), null);
}
{
  const {s, sites: [shed]} = village({buildings: ['shed']});
  const lots = ensureFoodStorage(s).lots;
  lots.food = [{n: 1, expires: 5 * DAY, site: shed.id}, {n: 1, expires: 5 * DAY + 10, site: undefined}];
  shed.condition = 25;
  s.rain = false;
  leakStoredFood(s, 100, PROJECTS);
  assert.equal(lots.food[0].expires, 5 * DAY, 'dry days do no harm');
  s.rain = true;
  leakStoredFood(s, 100, PROJECTS);
  assert(lots.food.some(l => l.site === shed.id && l.expires === 5 * DAY - 50));
  assert(leakRest(s, {restSite: shed.id}, PROJECTS) < 1);
}
console.log('PASS power cuts, battery reserve, priorities, export credits, cables, pipes, service rules, overhauls and leaks');
