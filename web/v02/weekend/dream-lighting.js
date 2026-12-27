import { sunlightAt } from './sunlight.js';

// Art direction follows the village clock. The simulation keeps its own solar rules.
export const DREAM_LIGHTS = {
  dawn: {label: 'Peach dawn', hour: 6, sun: '#ffd6a5', sky: '#e1d4d7', ground: '#97878a',
    fog: '#dbbcb9', direct: 2, ambient: 1.55, shadow: .58, angle: [-.75, .48, .46], bloom: .10, lamps: .55, paint: 1},
  opal: {label: 'Opal afternoon', hour: 13, sun: '#ffedce', sky: '#dfedfa', ground: '#9e9d86',
    fog: '#c0d6d7', direct: 2.28, ambient: 1.72, shadow: .68, angle: [-.46, .79, .4], bloom: .04, lamps: 0, paint: 1},
  blue: {label: 'Blue hour', hour: 19.5, sun: '#a5afff', sky: '#aebcfc', ground: '#4a6291',
    fog: '#637eac', direct: .65, ambient: 1.25, shadow: .64, angle: [-.66, .44, .61], bloom: .57, lamps: 1, paint: 1.2},
  // Raking light to pick out the relief of each roof and veranda in the catalog.
  clear: {label: 'Clear morning', hour: 9, sun: '#ffe3b9', sky: '#d2e3f5', ground: '#a39582',
    fog: '#c3d9ea', direct: 2.52, ambient: 1.64, shadow: .70, angle: [.72, .5, -.28], bloom: 0, lamps: 0, paint: 0},
};

const midnight = {
  hour: 24, sun: '#94aaff', sky: '#92a4ee', ground: '#495981',
  fog: '#43567b', direct: .42, ambient: 1.02, shadow: .34, bloom: .35, lamps: 1, paint: 1.2,
};
// The sun sets at 18:00. Without a stop here the afternoon slid straight from 13:00 into the
// blue hour, and by 16:00 a clear day already looked overcast.
const golden = {
  hour: 17, sun: '#ffc282', sky: '#e3d8dc', ground: '#9a887d',
  fog: '#e2c4ab', direct: 2.2, ambient: 1.55, shadow: .64, bloom: .10, lamps: .4, paint: 1,
};
const cycle = [{...midnight, hour: 0}, {...midnight, hour: 4.75}, DREAM_LIGHTS.dawn, DREAM_LIGHTS.opal, golden, DREAM_LIGHTS.blue, midnight];

export function lightingAt(time) {
  const sun = sunlightAt(time);
  const end = cycle.findIndex(preset => preset.hour > sun.hour);
  const from = cycle[end - 1], to = cycle[end];
  const phase = (sun.hour - from.hour) / (to.hour - from.hour);
  const blend = phase * phase * (3 - 2 * phase);
  return {sun, from, to, blend};
}
