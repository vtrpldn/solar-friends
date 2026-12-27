import { references, topics, recipeEvidence } from '../web/v02/weekend/evidence.js';
import assert from 'node:assert/strict';
import { village } from './fixtures.mjs';
import { firing, recoveryRate, assemblyHours, saturationKPa } from '../web/v02/library/physical-calibration.js';
import { PROJECTS, PROCESSES } from '../web/v02/weekend/simulation.js';
import { designBill } from '../web/v02/weekend/production-plan.js';
import { growthRate, BIOLOGY } from '../web/v02/weekend/biological-production.js';
import { physicalQuantity, materialMass } from '../web/v02/weekend/material-measures.js';
import { recipeBalance } from '../web/v02/weekend/production-accounting.js';

const { s } = village();
assert(Math.abs(saturationKPa(25) - 3.168) < 0.002);
s.weather = { temperatureC: 25, cloudCover: 0, rainMmPerHour: 0 };
assert.equal(growthRate(s, 'sun_adobe'), 1);
s.weather.rainMmPerHour = 2;
assert.equal(growthRate(s, 'sun_adobe'), 0);
assert.equal(growthRate(s, 'roof_adobe'), 0.55);
assert.equal(growthRate(s, 'compress'), 1);
assert.equal(BIOLOGY.compress.days, 28);
assert.equal(BIOLOGY.season.days, 56);
assert.equal(BIOLOGY.sun_adobe.days, 21);
assert.deepEqual(firing(112, 2), PROCESSES.tile_load.heat);
for (const [key, r] of Object.entries(PROCESSES)) {
  if (r.local) assert(recipeBalance(key, r).lossKg >= 0);
  if (!r.heat) continue;
  const fuel = materialMass(r.input.fuel ? { fuel: r.input.fuel } : { wood: r.input.wood });
  assert.equal(fuel * 15.6, r.heat.suppliedMJ);
  assert(r.heat.suppliedMJ >= r.heat.requiredMJ);
  assert(BIOLOGY[key].days >= 1.5);
}
assert.deepEqual(physicalQuantity('cement', PROCESSES.compress.input.cement), { amount: 6, unit: 'kg' });
assert.deepEqual(physicalQuantity('sifted', PROCESSES.compress.input.sifted), { amount: 120, unit: 'kg' });
assert.equal(PROCESSES.tile_load.input.fuel, 14);
assert.equal(PROCESSES.tile_pair.input.fuel, 6);
assert(PROCESSES.tile_load.heat.suppliedMJ / 8 < PROCESSES.tile_pair.heat.suppliedMJ / 2);
assert.equal(recoveryRate('wood', 50), 0.325);
assert.equal(recoveryRate('stone', 50), 0.9);
for (const def of Object.values(PROJECTS).filter((d) => d.kind === 'home')) {
  const wall = 2 * (def.size[0] + def.size[1]) * 2 * 2.6 * 0.8;
  for (const [id, kg] of Object.entries({ adobe_bricks: 350, blocks: 259, rammed: 570, bricks: 81 })) {
    const bill = designBill(def, { wall: id });
    const mass = materialMass({ [id]: bill[id] });
    assert(mass >= wall * kg - 1e-7 && mass < wall * kg + 20);
    assert(assemblyHours(def, bill) > 0);
  }
  const custom = designBill(def, { wall: 'adobe_bricks', finish: 'plaster' });
  assert(assemblyHours(def, custom) > def.construction.hours);
}
// Manual rammed earth takes 20 to 30 h/m³ including the mix, and the wall is
// 0.3 m thick. Screening is counted separately at the bench.
{
  const sections = 570 / materialMass({ rammed: 1 }) / PROCESSES.ram.output.rammed;
  const perCubicMetre = (sections * PROCESSES.ram.work * 0.45 / 60 + 1) / 0.3;
  assert(perCubicMetre > 20 && perCubicMetre < 30, String(perCubicMetre));
}
const listed = new Set(Object.values(topics).flatMap((topic) => topic.links));
assert.deepEqual(listed, new Set(Object.keys(references)));
for (const ref of Object.values(references)) {
  assert.equal(new URL(ref.url).protocol, 'https:');
  assert(ref.name && ref.note && ref.kind);
}
for (const [id, r] of Object.entries(PROCESSES)) {
  const evidence = recipeEvidence(id, r);
  for (const key of evidence.sources) assert(listed.has(key), id);
  if (r.local) assert(Number.isFinite(r.work) && r.work > 0 && evidence.basis, id);
}
console.log('Physical checks passed for sources, kiln fuel, curing, weather, salvage and wall quantities.');
