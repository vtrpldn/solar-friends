import assert from 'node:assert/strict';
import {village, DAY, HOUR} from './fixtures.mjs';
import {PROJECTS, tick} from '../web/v02/weekend/simulation.js';
import {ensureCultivation} from '../web/v02/weekend/cultivation.js';
import {upkeepStep} from '../web/v02/weekend/asset-upkeep.js';
import {farmAlerts} from '../web/v02/weekend/farm-alerts.js';

const {s, sites: [garden, greenhouse, orchard, coop, pen, empty], sys} = village({
  buildings: ['garden','greenhouse','orchard','coop','goat_pasture','goat-pasture-empty'],
  materials: {fodder: 3}, time: 30 * DAY
});
const [first, second, failed, expired] = ensureCultivation(s, garden).beds;
const [greens] = ensureCultivation(s, greenhouse).beds;
first.moisture = orchard.soilMoisture = 0;
Object.assign(failed, {stage: 'failed', moisture: 0, droughtDamage: 1});
Object.assign(expired, {stage: 'harvestable', moisture: 0, ripeAt: s.time - 9 * DAY});
assert.deepEqual(farmAlerts(s), [], 'idle soil, failed crops and expired harvests need no irrigation');

Object.assign(first, {stage: 'growing', moisture: .15, irrigation: false});
Object.assign(second, {stage: 'growing', moisture: .18});
const before = JSON.stringify(s);
const [warning] = farmAlerts(s);
assert.equal(JSON.stringify(s), before, 'observing the farm must not dispatch work or initialize care');
assert.equal(warning.id, 'dry-crops');
assert.equal(warning.severity, 'warning');
assert.equal(warning.screen, 'inspect');
assert.equal(warning.options.siteId, garden.id);
assert.match(warning.detail, /bed 1 .*15%.*Turn on irrigation/);
Object.assign(greens, {stage: 'harvestable', ripeAt: s.time, moisture: .09, droughtDamage: .3});
const [urgent] = farmAlerts(s);
assert.equal(urgent.severity, 'urgent');
assert.equal(urgent.options.siteId, greenhouse.id);
assert.match(urgent.title, /2 sites/, 'count sites once even with multiple dry beds');
greens.moisture = first.moisture = second.moisture = .2;
assert.deepEqual(farmAlerts(s), [], 'previous damage persists but the water shortage has ended');

orchard.irrigationPolicy = 'rainfed';
const fruit = {site: orchard.id, phase: 'growing', recipe: 'fruit'};
s.operations = [fruit];
assert.match(farmAlerts(s)[0].detail, /Fruit orchard.*rain-fed/);
Object.assign(fruit, {phase: 'process', ripeAt: s.time});
assert.equal(farmAlerts(s)[0].options.siteId, orchard.id);
fruit.droughtDamage = 1;
assert.deepEqual(farmAlerts(s), [], 'failed orchards await clearing');
fruit.droughtDamage = 0;
fruit.ripeAt = s.time - 28 * DAY;
assert.deepEqual(farmAlerts(s), [], 'lost fruit cannot be saved by irrigation');

coop.careUntil = pen.careUntil = s.time + 5 * HOUR;
sys.nodes[coop.id].water[0] = 2;
sys.nodes[pen.id].water[0] = 16;
upkeepStep(s, PROJECTS, .1);
assert.equal(empty.animalCare, undefined);
assert.deepEqual(farmAlerts(s), [], 'ordinary low rations dispatch care without alerting');
s.materials.fodder = 2;
const [short] = farmAlerts(s);
assert.equal(short.id, 'animal-care');
assert.match(short.detail, /Goat pen.*3 kg of fodder/);
assert.equal(short.severity, 'warning');
pen.animalCare.grazing = true;
assert.deepEqual(farmAlerts(s), [], 'grazing offsets one kilogram');
sys.nodes[pen.id].water[0] = 0;
assert.match(farmAlerts(s)[0].detail, /16 L of clean water/);
s.operations.push({site: pen.id, water: {kind: 'fresh'}});
assert.deepEqual(farmAlerts(s), [], 'water is already on its way');
s.materials.fodder = 0;
const job = s.upkeep.jobs.find(j => j.target === pen.id);
job.partsPaid = true;
assert.equal(farmAlerts(s)[0].options.siteId, coop.id, 'reserved fodder counts');
Object.assign(pen.animalCare, {feed: 0, water: 0});
pen.animalHealth = 70;
const alerts = farmAlerts(s);
assert.equal(alerts.length, 1);
assert.equal(alerts[0].severity, 'urgent');
assert.match(alerts[0].title, /2 sites/);
assert.equal(alerts[0].options.siteId, pen.id, 'the most neglected pen leads the group');
first.moisture = 0;
assert.equal(farmAlerts(s).length, 2, 'simultaneous crop and animal problems remain distinct');
assert.equal(farmAlerts(s)[0].id, 'animal-care', 'urgent alerts lead ordinary warnings');
assert.deepEqual(farmAlerts({...s, mode: 'sandbox'}), []);
assert.deepEqual(farmAlerts({...s, stage: 'arrival'}), []);
// Animals arrive to empty troughs. The first feed gets the morning before anyone is alarmed.
s.projects.push({id: 9999, key: 'coop', x: 80, z: 80, work: 1e9, animalHealth: 100, animalCare: {...coop.animalCare, feed: 0, water: 0}});
sys.nodes[9999] = {...sys.nodes[coop.id], id: 9999};
pen.removal = {};
coop.removal = {};
first.moisture = .5;
const [arrived] = farmAlerts(s);
assert.match(arrived.title, /first feed/);
assert.deepEqual([arrived.severity, arrived.delay, arrived.brief], ['warning', 4 * HOUR, true]);
s.projects.at(-1).animalHealth = 90;
assert.deepEqual(farmAlerts(s).map(a => [a.title, a.severity, a.delay]), [['Livestock need care', 'urgent', 0]]);
s.projects.pop();
coop.work = 0;
garden.removal = {};
assert.deepEqual(farmAlerts(s), [], 'unfinished and dismantled sites are excluded');

// The worst bed names a site's crop warning: failed, then past its harvest, then drought-damaged,
// then merely dry. Each bed below has one trouble, and they are taken away worst first.
{
  const {s, sites: [plot]} = village({buildings: ['garden'], time: 30 * DAY});
  const [lost, late, hurt, thirsty] = ensureCultivation(s, plot).beds;
  const said = () => s.messages.at(-1)?.text ?? s.messages.at(-1);
  const warning = () => { tick(s, .1); return plot.cropWarning; };
  Object.assign(lost, {stage: 'failed', moisture: .6, droughtDamage: 1});
  Object.assign(late, {stage: 'harvestable', moisture: .6, droughtDamage: 0, ripeAt: s.time - 9 * DAY});
  Object.assign(hurt, {stage: 'growing', moisture: .6, droughtDamage: .3});
  Object.assign(thirsty, {stage: 'growing', moisture: .1, droughtDamage: 0});
  assert.equal(warning(), 'failed');
  Object.assign(lost, {stage: 'empty', droughtDamage: 0});
  assert.equal(warning(), 'expired', 'a harvest left too long outranks drought damage in another bed');
  late.ripeAt = s.time;
  assert.equal(warning(), 'damaged', 'damage outranks a bed that is only dry');
  hurt.droughtDamage = 0;
  assert.equal(warning(), 'wilting');
  // One bed can be damaged and past its harvest at once.
  Object.assign(late, {ripeAt: s.time - 9 * DAY, droughtDamage: .3});
  assert.equal(warning(), 'expired', 'a damaged crop left too long is reported as past its harvest');
  Object.assign(late, {ripeAt: s.time, droughtDamage: 0});
  thirsty.moisture = .6;
  assert.equal(warning(), 'healthy');
}
console.log('PASS grouped farm alerts, actionable shortages and recoveries, and the worst bed naming a site\'s crop warning');
