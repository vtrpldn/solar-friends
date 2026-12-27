import assert from 'node:assert/strict';
import {village, DAY} from './fixtures.mjs';
import {save, restore, PROJECTS} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {GRID_POWER, gridBill, infrastructureStep} from '../web/v02/weekend/infrastructure.js';
import {financeSummary, financeTime, transact} from '../web/v02/weekend/finances.js';

function reload(s) {
  const next = restore(save(s));
  assert(next);
  assert.deepEqual(next.infrastructure.grid, s.infrastructure.grid);
  assert.deepEqual(financeSummary(next), financeSummary(s));
  return next;
}

// Start the 15 W shed light at 00:13 on Day 57. One-second utility steps
// leave a small carry at dawn. The evening updates the same transaction.
let {s} = village({money:10.12, time:56*DAY-1170, buildings:['shed']});
autoConnectUtilities(s, PROJECTS);
function through(end) {
  while (s.time < end) {
    s.time++;
    infrastructureStep(s, PROJECTS, 1, s.infrastructure);
  }
  s = reload(s);
  return financeSummary(s);
}
const morning = through(56*DAY+216);
assert.equal(financeTime(s.time), 'Day 57 · 10:37');
assert.equal(morning.balance, 10.03);
assert.equal(morning.entries[0].amount, -.09);
for (const [amount, key] of [[116,'outsideWork'],[-12,'commuting'],[-60,'household'],[-7.70,'transport']]) {
  transact(s, amount, key, key);
}
const evening = through(56*DAY+1999);
assert.equal(evening.balance, 46.24);
assert.equal(evening.entries.at(-1).time, morning.entries[0].time);
assert.equal(evening.entries.at(-1).amount, -.18);
const next = through(57*DAY+216);
assert.equal(financeTime(s.time), 'Day 58 · 10:37');
assert.equal(next.balance, 46.15);
assert.deepEqual(next.entries.map(e => e.amount), [-.09,-7.70,-60,-12,116,-.18]);
assert.deepEqual(next.categories, {outsideWork:116, commuting:-12, household:-60, transport:-7.70, electricity:-.27});
assert.equal(next.expenses, 79.97);
assert.equal(next.income, 116);
assert.deepEqual(next.daily.map(d => d.categories.electricity), [-18,-9]);

// The final cent must be visible as arrears even when almost all of it
// came from metered usage before the minimum was billed.
const cycle = GRID_POWER.cycleDays * DAY;
let {s:low} = village({money:28.49, time:0, buildings:['square']});
autoConnectUtilities(low, PROJECTS);
infrastructureStep(low, PROJECTS, 1550);
low.time = 1600;
infrastructureStep(low, PROJECTS, 50);
low = reload(low);
assert(Math.abs(low.finances.fractions.electricity + .890625) < 1e-9);
low.time = cycle;
infrastructureStep(low, PROJECTS, cycle-1600);
low.infrastructure.grid.enabled = false;
low = reload(low);
assert.equal(low.money, 0);
assert.equal(low.finances.expenses, 28.49);
assert.equal(gridBill(low.infrastructure.grid).unpaid.toFixed(2), '0.01');
transact(low, .02, 'sales', 'Sale');
infrastructureStep(low, PROJECTS, 1);
low = reload(low);
infrastructureStep(low, PROJECTS, 1);
assert.equal(low.money, .01);
assert.equal(low.finances.categories.electricity, -28.50);
assert.equal(low.finances.expenses, 28.50);
assert.equal(gridBill(low.infrastructure.grid).unpaid, 0);
console.log('PASS daily grid rows, cash reconciliation and last-cent arrears across reloads.');
