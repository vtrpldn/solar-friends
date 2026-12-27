import {DAY, HOUR, calendar, weatherAt} from './weather.js';

// Power cuts on the district line. ANEEL counts 4.66 interruptions and 9.3 hours without power per
// consumer in 2025, about two hours each. A village at the end of a rural feeder is assumed to do
// somewhat worse: about five ordinary cuts and two storm cuts a year, 20 hours in all.
// Every draw depends only on the land seed and the date, so a reload or Advance days meets the
// same cuts. See docs/economy-power.md.
export const OUTAGES = Object.freeze({firstDay: 10, wetDay: .022, dryDay: .01, minHours: .3, maxHours: 4.5,
  stormFrom: .4, stormMinHours: 2, stormMaxHours: 10});

function draw(seed, index, salt) {
  let x = (seed | 0) ^ Math.imul(index | 0, 0x45d9f3b) ^ salt;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// The ordinary fault due on a calendar day, or null. Short faults are far more common than long ones.
export function plannedFault(s, day, wet) {
  const seed = s.landSeed || 0;
  if (draw(seed, day, 811) >= (wet ? OUTAGES.wetDay : OUTAGES.dryDay)) return null;
  const length = draw(seed, day, 823) ** 2;
  return {hour: Math.floor(draw(seed, day, 821) * 24), hours: OUTAGES.minHours + (OUTAGES.maxHours - OUTAGES.minHours) * length};
}

export const gridDown = s => {
  const cut = s.infrastructure?.grid?.cut;
  return !!cut && s.time < cut.until;
};
// Whether the village can draw from or feed the public grid right now.
export const gridLive = s => s.infrastructure.grid.enabled && !gridDown(s);

// Starts a cut, or lengthens the one under way. Events may call this too.
export function cutGrid(s, hours, cause = 'fault') {
  if (!(hours > 0) || !s.infrastructure?.grid) return false;
  const grid = s.infrastructure.grid, until = s.time + hours * HOUR;
  if (gridDown(s) && grid.cut.until >= until) return false;
  grid.cut = {since: gridDown(s) ? grid.cut.since : s.time, until, cause};
  return true;
}

// Returns 'cut' or 'restored' when the supply changes, otherwise nothing.
export function outageStep(s) {
  const grid = s.infrastructure?.grid;
  if (!grid || s.mode === 'sandbox' || s.stage !== 'playing') return;
  if (grid.cut && s.time >= grid.cut.until) {
    delete grid.cut;
    return 'restored';
  }
  // The stronger the storm, the likelier it brings the line down and the longer the repair.
  const storm = s.storms?.active;
  if (storm && s.time >= storm.start && s.time < storm.end && grid.stormSeen !== storm.start) {
    grid.stormSeen = storm.start;
    const force = (storm.severity - OUTAGES.stormFrom) / (1 - OUTAGES.stormFrom);
    if (draw(s.landSeed || 0, Math.floor(storm.start / HOUR), 827) < force) {
      const already = gridDown(s);
      if (cutGrid(s, OUTAGES.stormMinHours + (OUTAGES.stormMaxHours - OUTAGES.stormMinHours) * force, 'storm') && !already) return 'cut';
    }
  }
  const {absoluteDay, hour} = calendar(s.time), now = absoluteDay * 24 + Math.floor(hour);
  if (grid.faultHour === now) return;
  grid.faultHour = now;
  if (s.time < OUTAGES.firstDay * DAY || gridDown(s)) return;
  const fault = plannedFault(s, absoluteDay, weatherAt(s).cloudCover >= .65);
  if (fault?.hour === Math.floor(hour) && cutGrid(s, fault.hours)) return 'cut';
}

export function outageText(s) {
  if (!gridDown(s)) return '';
  const {hour} = calendar(s.infrastructure.grid.cut.until), minutes = Math.floor(hour * 60);
  return 'back around ' + String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60 - minutes % 10).padStart(2, '0');
}

export function validOutage(grid) {
  const {cut, faultHour, stormSeen} = grid;
  return (faultHour === undefined || Number.isInteger(faultHour)) &&
    (stormSeen === undefined || Number.isFinite(stormSeen)) &&
    (cut === undefined || !!cut && Number.isFinite(cut.since) && Number.isFinite(cut.until) &&
      cut.since >= 0 && cut.until > cut.since && ['fault', 'storm'].includes(cut.cause));
}
