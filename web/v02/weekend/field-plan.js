import {CROPS} from './crops.js';

export function validFieldPlan(plan) {
  if (plan === undefined) return true;
  if (!plan || !Array.isArray(plan.crops)) return false;
  const {crops,rotation,autoBuy,irrigation} = plan;
  return (crops.length === 1 || crops.length === 2) &&
    new Set(crops).size === crops.length &&
    Array.from(crops).every(id => typeof id === 'string' && Object.hasOwn(CROPS,id)) &&
    (rotation === undefined || rotation === 'repeat' || rotation === 'rest' ||
      (rotation === 'alternate' && crops.length === 2)) &&
    (autoBuy === undefined || typeof autoBuy === 'boolean') &&
    (irrigation === undefined || typeof irrigation === 'boolean');
}

// bedLayout runs along each row before moving across to the next.
// One cell of length is shared between the two headlands.
export function fieldPlanting(index, plan, size) {
  if (!plan) return {crop:'greens'};
  const row = Math.floor(index / (size[1] - 1));
  const crop = plan.crops[row % plan.crops.length];
  if (plan.rotation === 'rest') return {crop, rotation:'rest'};
  if (plan.rotation === 'alternate') return {crop, rotation:plan.crops[(row+1) % 2]};
  return {crop};
}
