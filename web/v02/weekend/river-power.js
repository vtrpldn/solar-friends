import {elevationAt} from './elevation.js';
import {riverCenter, riverWidth} from './river-layout.js';
import {settingsFor} from './world-settings.js';
import {isTidalGenerator} from './marine.js';
import {nodeIndex} from './wild-land.js';
import {monthlyRiverFlow, REFERENCE_FLOW} from './hydrology.js';
import {calendar} from './weather.js';

// The mesh levels the channel for rendering. Estimate the drop available
// to a short millrace from the natural valley side on this bank. Never let
// a foundation or a player-made mound increase a river's power.
const sites = new WeakMap();
export function riverHead(s, site) {
  const {x, z} = site, seed = s.elevationSeed ?? s.landSeed, settings = settingsFor(s.landSeed);
  const previous = sites.get(site);
  if (previous && previous.x === x && previous.z === z && previous.seed === seed &&
      previous.landSeed === s.landSeed && previous.settings === settings) return previous.head;
  const row = (z + 1 - 32) * 2, centre = riverCenter(row, s.landSeed);
  const side = (x + 1 - 32) * 2 < centre ? -1 : 1;
  const shoulder = centre + side * (riverWidth(row, s.landSeed) + 15);
  const relief = Math.max(0, elevationAt(shoulder, row, seed) - elevationAt(centre, row, seed));
  const head = Math.min(5, .45 + relief * .45);
  sites.set(site, {x, z, seed, landSeed:s.landSeed, settings, head});
  return head;
}

// Intakes less than 16 m apart along the river compete for the same reach.
// Further downstream water can be used again at a different drop.
function sharingCount(s, site, generators, ignore) {
  let count = 1;
  for (const n of generators) {
    if (n.id !== ignore && n.kind === 'hydro' && n.enabled && n.serviceFactor !== 0 &&
        Math.abs(n.z - site.z) < 8 && !isTidalGenerator(s, n)) count++;
  }
  return count;
}

// The local withdrawal budget tracks a small fraction of a wider stream.
// At the reference discharge, 20 L/s passes through the non-consumptive
// channel. The intake handles up to 65 L/s. See docs/simulation-climate.md.
function outputKw(head, flow, count) {
  const cubicMetresPerSecond = Math.min(.065, .02 * flow / REFERENCE_FLOW) / count;
  return Math.min(2.34, 9.81 * head * .65 * cubicMetresPerSecond);
}

export function riverPower(s, site, generators) {
  return outputKw(riverHead(s, site), s.hydrology.flowLitersPerDay,
    sharingCount(s, site, generators, site.id));
}

// Read-only even before the first simulation tick. Monthly estimates omit
// unusual storms, withdrawals and delayed aquifer discharge.
export function riverPowerPreview(s, site, moving = null) {
  const generators = s.infrastructure?.nodes ? nodeIndex(s.infrastructure).live : [];
  const count = sharingCount(s, site, generators, moving);
  const head = riverHead(s, site);
  const condition = s.infrastructure?.nodes?.[moving]?.serviceFactor ?? 1;
  const estimate = flow => outputKw(head, flow, count) * condition;
  const current = s.hydrology?.flowLitersPerDay ?? monthlyRiverFlow(s, calendar(s.time).month).upstream;
  const daily = Array.from({length:12}, (_, month) => {
    const {upstream, runoff} = monthlyRiverFlow(s, month);
    return 24 * estimate(upstream + runoff);
  });
  const range = Math.min(...daily).toFixed(1) + '–' + Math.max(...daily).toFixed(1);
  return `River · ${head.toFixed(1)} m drop · ${Math.round(1000 * estimate(current))} W now · ~${range} kWh/day by season` +
    (count > 1 ? ` · ${count} share flow` : '');
}
