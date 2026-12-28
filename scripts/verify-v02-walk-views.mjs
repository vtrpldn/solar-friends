// The Access and Comfort views show the walks residents really take: the same places, the same
// ways and the same lengths. Looking at them changes nothing in the village.
import assert from 'node:assert/strict';
import {PROJECTS, enableFastNavigation, restore, save, tick} from '../web/v02/weekend/simulation.js';
import {ensureInfrastructure, syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {lensData} from '../web/v02/weekend/lens-data.js';
import {measuredWalks, walkMetres, walkViews} from '../web/v02/weekend/walk-views.js';
import {addSite, village} from './fixtures.mjs';

const detail = (s, id, p) => lensData(s, id).marks.find(m => m.projectId === p.id);

// A row of woodpiles across the straight line makes the way round longer; a ring shuts it.
{
  const {s} = village({sandbox: true});
  s.projects = [];
  const {x, z} = s.stock, bench = addSite(s, 'garden-bench', {x: x + 1, z: z + 9});
  const open = walkMetres(measuredWalks(s, 'access').of(bench));
  assert.match(detail(s, 'access', bench).detail, new RegExp(`^${open} m on foot from the shared supplies$`));
  for (let dx = -5; dx <= 7; dx++) addSite(s, 'woodpile', {x: x + dx, z: z + 5});
  const round = walkMetres(measuredWalks(s, 'access').of(bench)), mark = detail(s, 'access', bench);
  assert(round > open + 4, `a wall in the way makes the walk longer: ${open} m, then ${round} m`);
  assert.equal(mark.routes.length, 1, 'the way itself can be drawn');
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++)
    if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) addSite(s, 'woodpile', {x: bench.x + dx, z: bench.z + dz});
  assert.equal(measuredWalks(s, 'access').of(bench), null);
  assert.equal(detail(s, 'access', bench).tone, 'bad');
  assert.match(detail(s, 'access', bench).detail, /No way through/);
}

// The toilet the view names is the one a resident at the door goes to, by a walk of that length.
{
  const {s} = village({sandbox: true});
  s.projects = [];
  const {x, z} = s.stock;
  const home = addSite(s, 'house', {x: x + 6, z: z + 2}), near = addSite(s, 'eco_toilet', {x: x + 14, z: z + 3}), far = addSite(s, 'eco_toilet', {x: x + 6, z: z + 14});
  ensureInfrastructure(s); syncInfrastructure(s, PROJECTS);
  // The home's own toilet is full, so its people have to go out.
  const nodes = s.infrastructure.nodes; nodes[home.id].water[3] = nodes[home.id].capacity[3];
  const toilet = () => measuredWalks(s, 'comfort').of(home).find(w => w.kind === 'toilet');
  const visit = () => {
    const copy = restore(save(s)), shown = toilet(), [r] = copy.people;
    enableFastNavigation(copy);
    copy.people = [r];
    const [door] = shown.walk.points;
    Object.assign(r, {x: door.x, z: door.z, energy: 90, walk: [], target: null, job: null, operation: null, needTask: null, tentPhase: null, sleepUntil: null, downtime: null, action: 'idle'});
    r.needs = {hydration: 95, hunger: 95, bladder: 95, bowels: 12, hygiene: 95, social: 95, fun: 95};
    let walked = 0;
    for (let i = 0; i < 3000 && !(r.needTask?.elapsed > 0); i++) {
      const {x, z} = r;
      tick(copy, .1);
      walked += Math.hypot(r.x - x, r.z - z);
    }
    assert(r.needTask?.elapsed > 0, 'the resident gets there');
    assert.equal(r.needTask.site, shown.site, 'the view names the toilet residents use');
    assert(Math.abs(walked - shown.walk.cells) < .5, `the view says ${shown.walk.cells.toFixed(2)} cells, the resident walked ${walked.toFixed(2)}`);
    return shown.site;
  };
  const first = visit(), other = [near, far].find(p => p.id !== first);
  // A full tank sends them to the other one, and the view follows.
  nodes[first].water[3] = nodes[first].capacity[3];
  assert.equal(visit(), other.id);
  assert.match(detail(s, 'comfort', home).detail, /toilet \d+ m \(/);
  nodes[home.id].water[3] = 0;
  assert.equal(toilet().home, true);
  assert.match(detail(s, 'comfort', home).detail, /toilet at home/);
}

// Looking often, a little at a time, leaves the village exactly as it would have been. What was
// measured bit by bit agrees with a fresh look, also after the land changed.
{
  const {s} = village({materials: {food: 40}, buildings: ['house', 'eco_toilet', 'picnic-table']});
  const twin = restore(save(s)); s.time = twin.time;
  const watched = restore(save(s));
  for (const copy of [twin, watched]) enableFastNavigation(copy);
  const walks = {access: walkViews(), comfort: walkViews()};
  for (let i = 0; i < 6000; i++) {
    if (i === 3000) for (const copy of [twin, watched]) addSite(copy, 'woodpile', {x: copy.stock.x + 2, z: copy.stock.z + 2});
    tick(twin, .1); tick(watched, .1);
    if (i % 25 === 0) for (const [id, w] of Object.entries(walks)) { w.begin(watched, id); w.work(0); }
  }
  assert.equal(save(watched), save(twin), 'looking at the views changes nothing');
  for (const [id, w] of Object.entries(walks)) {
    w.begin(watched, id); w.work();
    for (const p of watched.projects) {
      const now = w.of(p), fresh = measuredWalks(watched, id).of(p);
      if (id === 'access') assert.equal(now && walkMetres(now), fresh && walkMetres(fresh), `${id}: ${p.key}`);
      else assert.deepEqual(now?.map(a => a.site ?? a.name), fresh?.map(a => a.site ?? a.name));
      if (PROJECTS[p.key].kind === 'wild-tree') break;
    }
  }
}
console.log('PASS access and comfort measure the walks residents take, follow changes and leave the village alone');
