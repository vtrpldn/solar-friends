// Roads that meet, covered ground, yards, shading and wild plants are worked out again only when
// layout-watch.js says the village moved. Build, pave, fell, relocate, resize and demolish, work
// everything out at every step anyway, and require the watch to have announced each change.
// Each tree's look is remembered as well, for as long as the groves stand where they did.
import assert from 'node:assert/strict';
import {PROJECTS, footprint, moveProject, placementError, plan, planField, planRoadLine, queueProduction, removeProject, resizeField, restore, save, tick} from '../web/v02/weekend/simulation.js';
import {watchLayout} from '../web/v02/weekend/layout-watch.js';
import {coveredRoadCells, roadConnections} from '../web/v02/weekend/village-road.js';
import {createLandSurface} from '../web/v02/weekend/land-surface.js';
import {createGroundWear} from '../web/v02/weekend/ground-wear.js';
import {resurface, roadFinish} from '../web/v02/weekend/road-finishes.js';
import {treeLook} from '../web/v02/weekend/natural-look.js';
import {village, DAY} from './fixtures.mjs';

let {s} = village({sandbox: true});
s.instantBuild = false;
const moved = watchLayout(PROJECTS), surface = createLandSurface(), wear = createGroundWear();
let shading = 0, before = null, announced = 0, needed = 0;
// Everything game.js keeps between frames, worked out afresh.
function derived() {
  const joins = roadConnections(s.projects, PROJECTS.road.work);
  if (surface.update(s.projects, PROJECTS, footprint, true)) shading++;
  wear.settle(s.projects, PROJECTS, footprint);
  return {
    shading, yards: wear.texture.version,
    roads: s.projects.filter(p => p.key === 'road').map(p => [p.id, p.x, p.z, p.rotation, p.work >= PROJECTS.road.work, roadFinish(p), joins(p.x, p.z)]).join(),
    covered: [...coveredRoadCells(s.projects, footprint)].join('|'),
    plants: s.projects.filter(p => !p.natural && !PROJECTS[p.key].natural && !p.felled).map(p => [p.id, p.x, p.z, p.rotation, p.fieldSize].join()).join('|'),
    stumps: s.projects.filter(p => p.felled).map(p => p.id).join(),
  };
}
const isTree = p => PROJECTS[p.key].kind === 'wild-tree';
// A copy of the game is a village nobody has looked at yet.
const looks = state => JSON.stringify(state.projects.filter(isTree).map(p => [p.id, treeLook(state, PROJECTS, p)]));
let compared = 0;
function look(what) {
  const told = moved(s), now = derived();
  const changed = Object.keys(now).filter(key => now[key] !== before?.[key]);
  assert(told || !changed.length, `${what} changed the ${changed} unannounced`);
  if (told) { compared++; assert.equal(looks(s), looks({...s}), `${what} left a tree with the look of another grove`); }
  if (told) announced++;
  if (changed.length) needed++;
  before = now;
  return changed;
}
const act = (what, error) => { assert(!error, `${what}: ${error}`); return look(what); };
function play(what, until, seconds = 3 * DAY) {
  for (let t = 0; t < seconds; t++) { if (until()) return; tick(s, 1); look(what); }
  assert.fail(`${what}: still waiting`);
}
function spot(key, {rotation = 0, details, ignore = null, fits = () => true} = {}) {
  for (let r = 4; r < 26; r++) for (let x = s.stock.x - r; x <= s.stock.x + r; x++) for (let z = s.stock.z - r; z <= s.stock.z + r; z++)
    if (Math.max(Math.abs(x - s.stock.x), Math.abs(z - s.stock.z)) === r && fits(x, z) &&
      !placementError(s, key, x, z, ignore, rotation, details)) return [x, z];
  assert.fail(`no room for ${key}`);
}
// Drawing a path replaces every project with a copy, so ask for them by number.
const newest = () => s.projects.at(-1).id, site = id => s.projects.find(p => p.id === id);
const done = id => site(id).work >= PROJECTS[site(id).key].work;

assert(look('the first look').length);
assert.deepEqual(look('a second look'), []);

act('planning a yard', plan(s, 'adobe-yard', ...spot('adobe-yard')));
const yard = newest();
play('building a yard', () => done(yard));

const [x, z] = spot('road');
planRoadLine(s, {x, z}, {x: x + 4, z});
assert(look('drawing a path').includes('roads'));
assert(before.covered, 'the yard stands on ground a path could cross');
const roads = s.projects.filter(p => p.key === 'road').map(p => p.id);
assert(roads.length >= 2, 'a path was drawn');
play('laying a path', () => roads.every(done));
resurface(s.projects, site(roads[0]), 'row', 'brick');
assert.deepEqual(look('repaving'), ['roads']);

const tree = s.projects.find(p => PROJECTS[p.key].kind === 'wild-tree' && !p.felled).id;
act('asking for a tree to be felled', queueProduction(s, tree, 'fell_tree'));
play('felling', () => site(tree).felled);
assert(before.stumps.split(',').includes(`${tree}`));

// Along one axis, along the other, then a quarter turn on the spot.
for (const [rotation, fits] of [[0, (x, z) => x !== site(yard).x && z === site(yard).z], [0, (x, z) => x === site(yard).x && z !== site(yard).z], [1, (x, z) => x === site(yard).x && z === site(yard).z]]) {
  const [x, z] = spot('adobe-yard', {rotation, ignore: yard, fits});
  act('asking to move the yard', moveProject(s, yard, x, z, rotation));
  play('moving the yard', () => !site(yard).removal);
  assert.deepEqual([site(yard).x, site(yard).z, site(yard).rotation], [x, z, rotation]);
}

const size = [4, 4];
act('marking out a field', planField(s, ...spot('field', {details: {fieldSize: size}}), size));
const field = newest();
assert(act('narrowing the field', resizeField(s, field, [3, 4])).includes('plants'));
assert(act('shortening the field', resizeField(s, field, [3, 3])).includes('plants'));

act('asking for the yard to go', removeProject(s, yard, 'demolish'));
play('demolishing', () => !site(yard));

s = restore(save(s));
assert(moved(s), 'another game is another layout');

// A tree that goes for good, or a new one, changes how its neighbours grew.
const grove = s.projects.filter(isTree), crowded = grove.find(p => grove.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 3).length > 3);
assert(crowded, 'a tree with neighbours');
const was = looks(s);
s.projects.splice(s.projects.indexOf(crowded), 1);
look('a tree taken off the map');
assert.notEqual(looks(s), was.replace(JSON.stringify([crowded.id, treeLook({...s, projects: grove}, PROJECTS, crowded)]) + ',', ''), 'its neighbours stand more in the open');
const sapling = {...crowded, id: s.nextId++, x: crowded.x + 9};
s.projects.push(sapling);
look('a tree come up elsewhere');
// As many trees as before but not the same ones, noticed only because a path is planned in the same moment.
const [roadX, roadZ] = spot('road'), path = {id: s.nextId++, key: 'road', x: roadX, z: roadZ, rotation: 0, work: 0, delivered: 0};
s.projects.splice(s.projects.indexOf(sapling), 1, {...crowded, id: s.nextId++}, path);
look('a tree moved as a path was planned');
// The same groves on other land.
s.landSeed++;
s.projects.pop();
look('other land');
s.landSeed--;
s.projects.push(path);
look('the land as it was');
assert(compared > 12);
assert(needed > 12 && announced <= needed + 3, `${announced} announcements for ${needed} changes`);
console.log(`PASS ${needed} changes of layout were all announced, in ${announced} announcements.`);
