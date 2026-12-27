// Panels write quantities one way: no trailing zeros, grouped thousands, spaced "x / y unit" levels.
import assert from 'node:assert/strict';
import { amount, outOf, facts } from '../web/v02/weekend/amounts.js';

assert.equal(amount(4), '4');
assert.equal(amount(3.9999828767123287), '4');
assert.equal(amount(1234.56), '1,234.6');
assert.equal(outOf(4, 3.9999828767123287, 'kWh'), '4 / 4 kWh');
assert.equal(outOf(0, 600, 'spaces'), '0 / 600 spaces');
assert.equal(facts('Powered', '', null, 'Clean water 6 / 6 L'), 'Powered\u00a0· Clean water 6 / 6 L');
assert.equal(facts('No batch in progress.', 'Powered'), 'No batch in progress. Powered');
