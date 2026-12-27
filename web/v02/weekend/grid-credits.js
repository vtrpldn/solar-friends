import {CREDIT_VALUE, SHARED_CREDIT_PRICE} from './economy-reference.js';
import {transact} from './finances.js';

// Net metering under Lei 14.300/2022. Energy sent to the grid becomes kWh credits. At the end of a
// billing cycle they first offset the village's own imports above the monthly minimum. What is left
// stays banked, or goes to neighbours through a shared-generation cooperative that pays for it.
export function exportEnergy(grid, kwh, hours) {
  grid.credits = (grid.credits || 0) + kwh;
  grid.exported = (grid.exported || 0) + kwh;
  grid.exporting = (grid.exporting || 0) + (hours ? kwh / hours : 0);
}

export function creditOutlook(grid, importedAboveMinimum) {
  const banked = grid.credits || 0, offset = Math.min(banked, Math.max(0, importedAboveMinimum));
  return {banked, offset, saving: offset * CREDIT_VALUE, spare: banked - offset, shared: (banked - offset) * SHARED_CREDIT_PRICE};
}

export function settleCredits(s, grid, importedAboveMinimum) {
  if (!(grid.credits > 0) || s.mode === 'sandbox') return;
  const {offset, saving, spare, shared} = creditOutlook(grid, importedAboveMinimum);
  grid.credits -= offset;
  if (saving > 0) transact(s, saving, 'electricity', 'Credits for energy sent to the grid');
  if (grid.shareCredits && spare > 0) {
    transact(s, shared, 'energy', 'Shared solar and hydro credits');
    grid.earned = (grid.earned || 0) + shared;
    grid.credits = 0;
  }
}

export function validCredits(grid) {
  return ['credits', 'exported', 'exporting', 'earned'].every(key => grid[key] === undefined || (Number.isFinite(grid[key]) && grid[key] >= 0)) &&
    ['shareCredits', 'exportNoted'].every(key => grid[key] === undefined || typeof grid[key] === 'boolean');
}
