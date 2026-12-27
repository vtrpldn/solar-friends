import {tick} from './simulation.js';
import {DAY} from './weather.js';

const resolveYield = () => {};

function createYielder() {
  if (globalThis.scheduler?.postTask) {
    return {yieldControl: () => scheduler.postTask(resolveYield, {priority: 'user-visible'})};
  }
  // Timer nesting clamps setTimeout in browsers, leaving gaps between batches.
  const channel = new MessageChannel();
  return {
    yieldControl: () => new Promise(resolve => {
      channel.port1.onmessage = resolve;
      channel.port2.postMessage(null);
    }),
    close: () => {
      channel.port1.close();
      channel.port2.close();
    },
  };
}

// Residents take the same short steps as simulationFrame while the village's slow systems
// (upkeep, utilities, crops, stores, planners) catch up once a game second. `exact` steps
// everything every tick, as normal play does. Fast advances use the largest step tick supports.
const SLOW_EVERY = 10;
export async function skipDays(state, days, {
  fast = false, exact = false, progress = () => {}, cancelled = () => false,
  yieldControl, watch,
  now = () => performance.now(),
} = {}) {
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new RangeError('Choose 1–365 whole days.');
  if (state.stage === 'arrival' || state.arrivalAnimating) throw new Error('Finish arriving first.');
  const stepSeconds = fast ? 1 : .1;
  const total = Math.round(days * DAY / stepSeconds);
  const paced = !fast && !exact;
  let steps = 0;
  const yielder = yieldControl ? {yieldControl} : createYielder();
  try {
    progress(0);
    while (steps < total) {
      await yielder.yieldControl();
      if (cancelled()) break;
      const started = now();
      // A paced batch ends on a whole game second, so stopping leaves no slow time owed.
      // Nothing else runs between the ticks of a batch, which tick() can make use of.
      let follows = false;
      do {
        if (paced) tick(state, stepSeconds, (steps + 1) % SLOW_EVERY ? 0 : 1, follows);
        else tick(state, stepSeconds, stepSeconds, follows);
        follows = true;
        steps++;
        if (watch && (!paced || steps % SLOW_EVERY === 0)) {
          const reasons=watch.crossing();
          if (reasons.length) {
            progress(steps / total);
            return {steps, completed:steps===total, reasons, target:days*DAY, elapsed:steps*stepSeconds};
          }
        }
      } while (steps < total && (now() - started < 12 || (paced && steps % SLOW_EVERY)));
      progress(steps / total);
    }
    return {steps, completed: steps === total,...(watch?{elapsed:steps*stepSeconds,target:days*DAY}:{})};
  } finally {
    yielder.close?.();
  }
}
