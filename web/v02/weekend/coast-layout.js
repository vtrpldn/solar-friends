// World metres, with the shore opposite the entrance. The same high-water
// contour anchors the preview, sand, river mouth and permanent land use.
import {OCEAN_REACH,settingsFor} from './world-settings.js';
import {terrainNoise} from './terrain-noise.js';
import {HOUR,elapsedMinutes} from './weather.js';
import {MAP_HALF} from './map-size.js';

export const reachMetres = percent => Math.round(2*MAP_HALF*percent/100);
// The two noise bands displace the coast by at most 9 + 3 metres. Reject
// distant rows before evaluating noise in route searches and river queries.
const earliestShore = MAP_HALF - reachMetres(OCEAN_REACH.max) - 12;
export function nearCoast(z,seed) {
  if(z<earliestShore)return false;
  const {coast,oceanReach} = settingsFor(seed);
  return coast==='ocean' && z >= MAP_HALF - reachMetres(oceanReach) - 12;
}
export const isCoastal = seed => settingsFor(seed).coast === 'ocean';
export function shoreZ(x, seed) {
  const broad = terrainNoise(x/63, 1.7, seed ^ 0x13bd7);
  const cove = terrainNoise(x/26, 6.2, seed ^ 0x70c49);
  const base = MAP_HALF - reachMetres(settingsFor(seed).oceanReach);
  // Soften only the deepest incursions. The clearing camp foundation ends
  // at +10 m and must retain the full ten-metre beach in front of it.
  const spread = Math.min(1,(base-21)/12);
  return base + (broad - .5)*18*spread + (cove - .5)*6*spread;
}

// Grid coordinates, margin in metres inland. Keep the common inland path
// cheap: routing tests a great many squares far from the shore.
export const BEACH = 10;
export function coastAt(x, z, margin, seed) {
  const wz = (z-32)*2;
  return nearCoast(wz+margin,seed) &&
    wz + margin >= shoreZ((x-32)*2, seed);
}
export const seaIntake = (x,z,seed) => coastAt(x,z,18,seed) && !coastAt(x,z,BEACH,seed);

// A semidiurnal game tide. The four-hour collecting window straddles low
// water. Derive everything from village time so saves and fast-forward agree.
// Keep window comparisons and countdowns in game minutes. The period
// is exactly 744 minutes, but a repeating fraction in simulation seconds.
const period=744, halfWindow=120;
export const TIDE_PERIOD=period/60*HOUR;
export function tideAt(time) {
  const clock=elapsedMinutes(time);
  const t = (clock + period/2) % period - period/2;
  const low = Math.abs(t) <= halfWindow;
  const level = .5 - .5*Math.cos(t * (2*Math.PI/period));
  const until = low ? halfWindow-t : (t < 0 ? 0 : period)-halfWindow-t;
  return {level, low, progress:t/period+.5, phase:low ? 'Low tide' : level>.86 ? 'High tide' : t<0 ? 'Falling tide' : 'Rising tide',
    minutes:Math.ceil(until)};
}
export function tideText(time) {
  const {phase,low,minutes} = tideAt(time);
  return phase+' · Shellfish gathering '+(low?'closes':'opens')+' in '+Math.floor(minutes/60)+'h '+minutes%60+'m';
}
