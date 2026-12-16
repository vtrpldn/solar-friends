// World metres, with the shore opposite the entrance. The same high-water
// contour anchors the preview, sand, river mouth and permanent land use.
import {settingsFor} from './world-settings.js';
import {terrainNoise} from './terrain-noise.js';
import {HOUR} from './weather.js';
import {MAP_HALF} from './map-size.js';

export const isCoastal = seed => settingsFor(seed).coast === 'ocean';
export function shoreZ(x, seed) {
  const broad = terrainNoise(x/63, 1.7, seed ^ 0x13bd7);
  const cove = terrainNoise(x/26, 6.2, seed ^ 0x70c49);
  return MAP_HALF - 38 + (broad - .5)*18 + (cove - .5)*6;
}

// Grid coordinates, margin in metres inland. Keep the common inland path
// cheap: routing tests a great many squares far from the shore.
export const BEACH = 10;
export function coastAt(x, z, margin, seed) {
  const wz = (z-32)*2;
  return wz + margin >= MAP_HALF - 50 && isCoastal(seed) &&
    wz + margin >= shoreZ((x-32)*2, seed);
}
export const seaIntake = (x,z,seed) => coastAt(x,z,18,seed) && !coastAt(x,z,BEACH,seed);

// A semidiurnal game tide. The four-hour collecting window straddles low
// water. Derive everything from village time so saves and fast-forward agree.
const period = 12.4 * HOUR, halfWindow = 2 * HOUR;
export function tideAt(time) {
  const t = (time + period/2) % period - period/2;
  const low = Math.abs(t) <= halfWindow;
  const level = .5 - .5*Math.cos(t * (2*Math.PI/period));
  const until = low ? halfWindow-t : (t < 0 ? 0 : period)-halfWindow-t;
  return {level, low, progress:t/period+.5, phase:low ? 'Low tide' : level>.86 ? 'High tide' : t<0 ? 'Falling tide' : 'Rising tide',
    minutes:Math.ceil(until * 60/HOUR)};
}
export function tideText(time) {
  const {phase,low,minutes} = tideAt(time);
  return phase+' · Shellfish gathering '+(low?'closes':'opens')+' in '+Math.floor(minutes/60)+'h '+minutes%60+'m';
}
