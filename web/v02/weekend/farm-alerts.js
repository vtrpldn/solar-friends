// HUD observations only. The simulation owns growth, feeding and job dispatch.
import {PROJECTS} from './simulation.js';
import {tendedProjects} from './wild-land.js';
import {projectLabel} from './project-names.js';
import {CROPS, harvestExpired} from './cultivation.js';
import {cropCycle, CROP_CARE, GAME_DAY} from './biological-production.js';
import {HOUR} from './weather.js';
import {strayText} from './goat-escapes.js';
import {ANIMAL_RATIONS, canGraze, daysOfCare, rationFor} from './animal-care.js';

// Beds and whole-site crops both wilt below 20% moisture. Only dry soil below
// 10% advances drought damage. Previous damage persists after the soil recovers.
function dryPlanting(s, p, op) {
  let worst;
  function check(moisture, crop, bed) {
    if (!(moisture < .2) || crop.droughtDamage >= 1) return;
    const loss = moisture < .1 ? crop.droughtDamage || 0 : 0;
    if (!worst || loss > worst.loss || loss === worst.loss && moisture < worst.moisture)
      worst = {loss, moisture, bed};
  }
  for (const b of p.cultivation?.beds || []) {
    if (b.stage === 'growing' || b.stage === 'harvestable' && !harvestExpired(b, s.time))
      check(b.moisture, b, b);
  }
  if (op) check(p.soilMoisture, op);
  if (!worst) return;
  const {bed, moisture, loss} = worst;
  const where = projectLabel(p, PROJECTS, s) + (bed ? `, bed ${bed.id + 1} · ${CROPS[bed.crop].name}` : '');
  const hint = s.infrastructure.nodes[p.id]?.enabled === false ? 'Switch the site back on.'
    : bed && !bed.irrigation ? 'Turn on irrigation for this bed.'
    : !bed && p.irrigationPolicy === 'rainfed' ? 'Change rain-fed irrigation in Resources.'
    : 'Check the water supply for irrigation.';
  return {p, bedId: bed?.id, urgent: loss > 0, loss, moisture, detail: `${where} · ${Math.floor(moisture * 100)}% soil moisture. ${hint}`};
}

function animalShortage(s, p, kind, job, deliveringWater) {
  const a = p.animalCare, ration = ANIMAL_RATIONS[kind] && rationFor(p, kind);
  if (!a || !ration || p.key === 'goat-pasture-empty' && !p.stocked) return;
  const hours = 24 * daysOfCare(p, kind, ration);
  if (hours > 6) return;
  const fodder = ration.fodder - (kind === 'goat_pasture' && canGraze(p) ? 1 : 0);
  const shortFeed = !job?.partsPaid && (s.materials.fodder || 0) < fodder;
  const water = s.infrastructure.nodes[p.id]?.water[0] ?? 0;
  const shortWater = !job?.waterPaid && water + 1e-8 < ration.water;
  const health = p.animalHealth ?? 100;
  // Troughs start empty. Give the initial delivery time to arrive, and keep
  // routine top-ups quiet unless supplies are missing or health is falling.
  if (!shortFeed && (!shortWater || deliveringWater) && (hours > 0 || health >= 99)) return;
  const supplies = [shortFeed && `${fodder} kg of fodder`, shortWater && `${ration.water} L of clean water`].filter(Boolean);
  const hint = supplies.length ? `A refill needs ${supplies.join(' and ')}.`
    : job?.waterPaid ? 'A resident is refilling the trough.'
    : 'Check access for the resident bringing supplies.';
  const name = projectLabel(p, PROJECTS, s);
  const remaining = hours > 0 ? `about ${Math.ceil(hours)} h left` : 'empty trough';
  // At 15 health points lost per day, the first five points mean eight
  // hours without care. Give a depleted herd priority on subsequent visits.
  // Animals come to empty troughs, and the first feed is a trip or a walk away. That is a warning
  // only once it has taken half a morning. A pen that ran low was already reported at six hours.
  return {p, arriving: hours === 0 && health >= 95, urgent: hours === 0 && health < 95, hours, health, detail: `${name} · ${remaining}. ${hint}`};
}

// Every affected site, worst first.
export function farmIssues(s) {
  if (s.mode === 'sandbox' || s.stage !== 'playing') return {dry: [], hungry: [], loose: []};
  const crops = new Map(), deliveries = new Set(), jobs = new Map();
  for (const op of s.operations || []) {
    if (op.done) continue;
    if (op.water?.kind === 'fresh') deliveries.add(op.site);
    if (!CROP_CARE[op.recipe]) continue;
    // The whole-site harvest loses its last recoverable yield after two windows.
    if (op.phase === 'growing' || op.phase === 'process' && op.ripeAt != null &&
        s.time - op.ripeAt < 2 * cropCycle(s,op.recipe).window * GAME_DAY) crops.set(op.site, op);
  }
  for (const job of s.upkeep?.jobs || []) if (job.care && !job.done) jobs.set(job.target, job);
  const dry = [], hungry = [], loose = [];
  for (const p of tendedProjects(s, PROJECTS)) {
    const def = PROJECTS[p.key];
    if (p.removal || p.felled || p.work < def.work) continue;
    if (p.cultivation || crops.has(p.id)) {
      const issue = dryPlanting(s, p, crops.get(p.id));
      if (issue) dry.push(issue);
    }
    if (p.strays?.seen) loose.push({p, urgent: !!p.strays.browsing, detail: `${projectLabel(p, PROJECTS, s)} · ${strayText(p)}`});
    else if (p.animalCare) {
      const issue = animalShortage(s, p, def.kind, jobs.get(p.id), deliveries.has(p.id));
      if (issue) hungry.push(issue);
    }
  }
  dry.sort((a, b) => b.loss - a.loss || a.moisture - b.moisture);
  hungry.sort((a, b) => a.hours - b.hours || a.health - b.health);
  return {dry, hungry, loose};
}

export function farmAlerts(s) {
  const {dry, hungry, loose} = farmIssues(s);
  const alerts = [];
  function add(id, list, title, action, delay, brief) {
    if (!list.length) return;
    const {p, bedId, urgent, detail} = list[0];
    alerts.push({id, severity: urgent ? 'urgent' : 'warning', title: title + (list.length > 1 ? ` at ${list.length} sites` : ''),
      detail, action, screen: 'inspect', options: {siteId: p.id, bedId}, delay: urgent ? 0 : delay, keys: list.map(i => 'p' + i.p.id), ...(brief && {brief})});
  }
  add('goats-out', loose, 'The goats are out', 'Inspect pen', 0);
  add('dry-crops', dry, dry[0]?.urgent ? 'Damaged crops need water' : 'Crops are wilting', 'Inspect crops', 2 * HOUR);
  const settled = hungry.filter(i => !i.arriving);
  if (settled.length) add('animal-care', settled, 'Livestock need care', 'Inspect pen', 0);
  else add('animal-care', hungry, 'Livestock are waiting for a first feed', 'Inspect pen', 4 * HOUR, true);
  return alerts.sort((a, b) => Number(b.severity === 'urgent') - Number(a.severity === 'urgent'));
}
