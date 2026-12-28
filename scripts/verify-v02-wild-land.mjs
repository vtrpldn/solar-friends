// The per-tick loops skip wild trees, and most look only at the sites that concern them
// (web/v02/weekend/wild-land.js). Skipping must never change a village: every scenario here is
// played twice, shortcuts on and off, and the saves must match.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PROJECTS, enableFastNavigation, moveProject, plan, planField, placementError, queueProduction, removeProject, restore, save, storageCapacity, tick} from '../web/v02/weekend/simulation.js';
import {ECOVILLAGES, createEcovillage} from '../web/v02/weekend/ecovillages.js';
import {setWildShortcuts, landIndex, WILD_KIND} from '../web/v02/weekend/wild-land.js';
import {CROP_CARE} from '../web/v02/weekend/biological-production.js';
import {village, DAY} from './fixtures.mjs';

const isTree = p => PROJECTS[p.key].kind === WILD_KIND;
// One building of every kind that grows a crop. Random play can go a long time without tiring the
// soil of one of them, and a list that left that kind out would pass.
const CROP_SITES = [...new Set(Object.values(CROP_CARE).map(care => care.kind))]
  .map(kind => Object.keys(PROJECTS).find(key => PROJECTS[key].kind === kind && key !== 'field'));
// Things that change the project and node lists while the shortcuts hold their caches.
function disturb(s, step, did, name) {
  // A moved site and a new one among hundreds of finished ones. Both spots are free in this village.
  if (name === 'established village' && step === 200) {
    did.move = {id: s.projects.find(p => p.key === 'garden-bench').id, x: 26, z: 41};
    assert.equal(moveProject(s, did.move.id, did.move.x, did.move.z), '');
    assert.equal(planField(s, 16, 20, [3, 3]), '');
    did.field = s.projects.at(-1).id;
    // Tired soil: a resident brings compost to a grove, and an idle quintal mends on its own.
    for (const p of s.projects) {
      if (PROJECTS[p.key].kind === 'grove') p.soilFertility = .65;
      if (PROJECTS[p.key].kind === 'quintal') p.soilFertility = .8;
    }
  }
  // Tired soil under every crop, then each kind's own crop started.
  if (name === 'every crop kind' && step === 200) for (const p of s.projects) if (CROP_SITES.includes(p.key)) p.soilFertility = .5;
  if (name === 'every crop kind' && step === 400) for (const p of s.projects) if (CROP_SITES.includes(p.key))
    queueProduction(s, p.id, Object.keys(CROP_CARE).find(recipe => CROP_CARE[recipe].kind === PROJECTS[p.key].kind));
  // Hens about to go hungry: the village says so in the tick it happens.
  if (name === 'built village' && step === 200) for (const p of s.projects) if (p.animalCare) {
    p.animalHealth = 50.004;
    p.animalCare.feed = p.animalCare.water = 0;
  }
  // Nothing wears in a sandbox, so only the switch itself tells the network about it.
  if (name === 'established sandbox' && step === 200) s.projects.find(p => p.coldStorage).coolingEnabled = false;
  if (step === 300) {
    const tree = s.projects.find(p => isTree(p) && !p.felled);
    did.fell = !!tree && queueProduction(s, tree.id, 'fell_tree') === '';
  }
  if (step === 600 && !name.startsWith('established')) {
    for (let z = s.stock.z - 8, placed = false; !placed && z <= s.stock.z + 8; z++)
      for (let x = s.stock.x - 8; x <= s.stock.x + 8; x++)
        if (!placementError(s, 'gathering', x, z)) { plan(s, 'gathering', x, z); placed = true; break; }
  }
  // Taking down a hall keeps everyone busy for days, so the established village carries its bench first.
  const demolishAt = name === 'established village' ? did.move?.done + 100 : 1500;
  if (step === demolishAt && name !== 'every crop kind') {
    did.demolish = s.projects.some(p => !p.natural && p.work >= PROJECTS[p.key].work && removeProject(s, p.id, 'demolish') === '');
  }
}
const established = mode => { const s = createEcovillage(ECOVILLAGES[0], mode); enableFastNavigation(s); return s; };
const SCENARIOS = {
  'new village': () => village().s,
  'built village': () => village({money: 50000, materials: {food: 60, fodder: 40}, buildings: ['honesty-stall', 'swap-corner', 'shared-fridge', 'own-plots', 'kitchen', 'well', 'garden', 'solar_farm', 'coop', 'wetland', 'water-pump', 'workshop', 'shed', 'eco_toilet', 'rain-barrel', 'greenhouse']}).s,
  'every crop kind': () => village({money: 90000, materials: {seedlings: 200, tree_starts: 60, compost: 80, food: 120, meals: 60, seeds: 60, bamboo_starts: 40, coffee_seedlings: 40, banana_starts: 40},
    buildings: [...CROP_SITES, 'well', 'kitchen', 'shed']}).s,
  'established village': () => established('story'),
  'established sandbox': () => established('sandbox'),
  'day-100 save': () => { const s = restore(readFileSync(new URL('../docs/balance/evidence/2026-11-17-integrated-day-100-save.json', import.meta.url), 'utf8')); enableFastNavigation(s); return s; },
};
// The bench is carried on the first full working day, just before a day is out.
const LENGTH = {'established village': 1.1, 'established sandbox': .25}; // Days; a thousand projects take a while.
function play(name, shortcuts) {
  setWildShortcuts(shortcuts);
  try {
    const s = SCENARIOS[name](), saves = [], did = {};
    for (let step = 0; step < (LENGTH[name] || 1.5) * DAY; step++) {
      disturb(s, step, did, name);
      tick(s, 1);
      // Compare right after a move as well: the next new site has every node written again.
      const {move} = did, moved = move && !move.done && s.projects.find(p => p.id === move.id).x === move.x;
      // The room in the stores only shows in a save once they are full, so it is compared too.
      if (step % 400 === 399 || step === move?.done + 1) saves.push(save(s) + storageCapacity(s));
      if (moved) move.done = step;
    }
    return {s, saves, did};
  } finally { setWildShortcuts(true); }
}
for (const name of Object.keys(SCENARIOS)) {
  const fast = play(name, true), plain = play(name, false);
  fast.saves.forEach((text, i) => assert(text === plain.saves[i], `${name}: the village differs with the wild-tree shortcuts by save ${i + 1}`));
  const trees = fast.s.projects.filter(isTree);
  // What the shortcuts rely on: nothing tends a tree, and its utility node stays empty.
  for (const p of trees) {
    assert.deepEqual(['cultivation', 'animalCare', 'solarUpgrade', 'condition', 'soilFertility', 'coldStorage', 'batteryAgeDays'].filter(k => p[k] !== undefined), [], `${name}: a wild tree gained state the shortcuts skip`);
    assert(!(p.billOfMaterials?.batteries || p.billOfMaterials?.panels), `${name}: a wild tree has power equipment`);
    const node = fast.s.infrastructure.nodes[p.id];
    assert(node.enabled === true && !node.battery && !node.charge && node.capacity.every(n => n === 0) && !node.maintainFresh && !node.maintainSanitation, `${name}: a wild tree's utility node is not empty`);
  }
  if (name === 'every crop kind') {
    const tended = fast.s.projects.filter(p => CROP_SITES.includes(p.key));
    assert.equal(tended.length, CROP_SITES.length, 'one site of every crop kind was built');
    // Gardens and greenhouses keep their soil bed by bed; the other six mend or are given compost.
    assert.equal(tended.filter(p => p.soilFertility > .5).length, 6, 'tired soil mended wherever a site keeps its own');
  }
  if (name === 'built village') assert(fast.did.demolish, 'a building was queued for demolition');
  if (name === 'established village') {
    assert(fast.did.move.done, 'residents moved the bench');
    assert(fast.s.projects.find(p => p.id === fast.did.field).cultivation.beds.some(b => b.stage !== 'unprepared'), 'residents work the new field');
  }
  if (name === 'new village') {
    assert(trees.length > 100, 'a new plot is mostly wild trees');
    assert(trees.some(p => p.felled), 'the queued tree was felled');
    assert.equal(landIndex(fast.s, PROJECTS).tended.length, fast.s.projects.length - trees.length);
  }
}

// Saves leave out resting wild-tree nodes and restore rebuilds them.
{
  const {s} = play('new village', true);
  const text = save(s), saved = JSON.parse(text).infrastructure.nodes, live = s.infrastructure.nodes;
  const missing = Object.keys(live).filter(id => !saved[id]);
  assert(missing.length > 100, 'a new village saves without its tree nodes');
  assert(missing.every(id => live[id].kind === WILD_KIND), 'only wild-tree nodes are left out of a save');
  assert(text.length < JSON.stringify(s).length / 2, 'tree nodes were most of the save');
  const loaded = restore(text);
  assert(loaded, 'a save without tree nodes loads');
  assert(JSON.stringify(loaded.infrastructure.nodes) === JSON.stringify(live), 'loading rebuilds exactly the nodes that were left out');
  // A tree node that carries anything is kept.
  const odd = live[missing[0]];
  odd.water[0] = 3;
  assert(JSON.parse(save(s)).infrastructure.nodes[odd.id], 'a tree node holding water stays in the save');
  odd.water[0] = 0;
  const again = restore(save(loaded));
  enableFastNavigation(loaded); enableFastNavigation(again);
  for (let i = 0; i < 2000; i++) { tick(loaded, 1); tick(again, 1); }
  assert(save(again) === save(loaded), 'a village plays on the same after one more save and load');
}
console.log('Wild-tree shortcuts leave every scenario unchanged.');
