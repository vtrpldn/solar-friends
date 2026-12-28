import {counted} from './amounts.js';
import {projectLabel} from './project-names.js';
import {DRYING,dryingEta} from './solar-drying.js';
import {DAY} from './weather.js';
import {BIOLOGY, CROP_CARE, growthRate, honeyRate} from './biological-production.js';
import {CROPS, harvestExpired, daysToHarvest} from './cultivation.js';
import {ANIMAL_RATIONS, HERD_SIZE, animalAvailable, daysOfCare, rationFor} from './animal-care.js';

// Read-only projections: never advance the village or initialize missing state.
export function upcomingMilestones(s, days, {projects = {}} = {}) {
  const events = [];
  // `group` names what several events share, for screens that tell them together.
  const add = (at, title, detail, estimated = false, group) => {
    if (!Number.isFinite(at)) return;
    const remaining = Math.max(0, at - s.time);
    events.push({remaining, title, detail, estimated, withinSkip: remaining <= days * DAY, ...(group && {group})});
  };
  const siteName = p => projectLabel(p, projects);
  if (s.mode !== 'sandbox') {
    for (const p of s.projects || []) for (const b of p.cultivation?.beds || []) {
      const crop = CROPS[b.crop];
      if (!crop) continue;
      const label = `${crop.name} · ${siteName(p)}, bed ${b.id + 1}`;
      if (b.stage === 'growing') {
        add(s.time + daysToHarvest(s,p,b) * DAY, `${label}: ready to harvest`, 'At current soil and seasonal conditions; resident harvesting still required.', true, crop.name);
      }
      if (b.stage === 'harvestable' && !harvestExpired(b,s.time)) add(s.time, `${label}: ready to harvest`, 'Ready now; queue harvesting before advancing time.', false, crop.name);
    }
    for (const op of s.operations || []) {
      const biology = BIOLOGY[op.recipe];
      if (op.done || !biology || op.farm || ['eggs', 'milk'].includes(op.recipe)) continue;
      const p = s.projects?.find(p => p.id === op.site);
      const label = `${op.recipe.replaceAll('_', ' ')}${p ? ` · ${siteName(p)}` : ''}`;
      if (op.phase === 'growing') {
        if(DRYING[op.recipe]){
          add(dryingEta(s,op), `${label}: trays dry`, 'Based on forecast sunshine. Residents must unload the trays.', true);
          continue;
        }
        const moisture = CROP_CARE[op.recipe] && p ? (p.soilMoisture ?? .75) : 1;
        const fertility = CROP_CARE[op.recipe] && p ? .5 + .5 * (p.soilFertility ?? 1) : 1;
        const rate = op.recipe==='honey' ? honeyRate(s,p) : growthRate(s, op.recipe) * (moisture < .1 ? 0 : Math.min(1, moisture / .4)) * fertility;
        if (rate > 0) add(s.time + op.growthRemaining / rate, `${label}: ready for collection`, 'At current conditions; resident collection work still required.', true);
      }
      if (op.phase === 'process' && op.ripeAt !== undefined && !op.failed) add(s.time, `${label}: ready for collection`, 'Ready now; resident collection work still required.');
    }
    for (const p of s.projects || []) {
      const kind = projects[p.key]?.kind || p.key;
      const ration = ANIMAL_RATIONS[kind] && rationFor(p, kind), care = p.animalCare;
      if (!ration || !care || (projects[p.key] && p.work < projects[p.key].work)) continue;
      if (care.brood) add(s.time + care.brood.left * DAY, `${siteName(p)}: ${HERD_SIZE[kind]} young ${kind === 'coop' ? 'hens' : 'goats'} join the herd`, 'With daily feed and water at full health.', true);
      const available = animalAvailable(p);
      const produce = ration.product === 'eggs' ? counted(available, 'egg') : `${available} L of milk`;
      if (available > 0) add(s.time, `${siteName(p)}: ${produce} ready to collect`, 'Ready now; residents still need to collect the produce.');
      if (available >= ration.batch * 2) continue;
      const daysToNext = animalProductionDays(p, ration);
      const suppliedDays = daysOfCare(p, kind, ration);
      const title = `${siteName(p)}: ${ration.product === 'eggs' ? 'next egg laid' : 'next litre of milk ready'}`;
      if (daysToNext <= suppliedDays) add(s.time + daysToNext * DAY, title, 'Based on current health, feed, and drinking water; collection is separate.', true);
      else events.push({remaining: Infinity, title, detail: 'Waiting for animal care: replenish feed and drinking water before production can reach the next unit.', estimated: true, withinSkip: false, blocked: true});
    }
  }
  return events.sort((a, b) => a.remaining - b.remaining || a.title.localeCompare(b.title));
}

export function milestoneTime(event) {
  if (event.blocked) return 'Needs care';
  if (event.remaining === 0) return 'Now';
  const hours = event.remaining / DAY * 24;
  return `${event.estimated ? 'About ' : 'In '}${hours < 24 ? `${Math.max(1, Math.ceil(hours))}h` : `${counted(hours / 24, 'day')}`}`;
}

// animalStep restores five health points per fed day and produces continuously.
// Integrate that same recovery curve until the next whole unit is available.
export function animalProductionDays(p, ration) {
  const health = Math.max(0, Math.min(100, p.animalHealth ?? 100));
  const needed = Math.max(0, 1 - p.animalCare.pending) / ration.dailyOutput;
  const recoveryDays = (100 - health) / 5;
  const duringRecovery = (health * recoveryDays + 2.5 * recoveryDays ** 2) / 100;
  return needed <= duringRecovery
    ? (200 * needed) / (Math.sqrt(health ** 2 + 1000 * needed) + health)
    : recoveryDays + needed - duringRecovery;
}
