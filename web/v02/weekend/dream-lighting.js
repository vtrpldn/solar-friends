import { sunlightAt } from './sunlight.js';

// Art direction follows the village clock. The simulation keeps its own solar rules.
export const DREAM_LIGHTS = {
  dawn: {label: 'Peach dawn', hour: 6, sun: '#ffd29e', sky: '#f2c6ca', ground: '#897aa9',
    fog: '#d5a8b5', direct: 2.2, ambient: 1.45, shadow: .65, angle: [-.75, .48, .46], bloom: .22, lamps: .55, paint: 1.1},
  opal: {label: 'Opal afternoon', hour: 13, sun: '#fff0bc', sky: '#e2f6ff', ground: '#6d9eae',
    fog: '#add3df', direct: 2.5, ambient: 1.6, shadow: .74, angle: [-.46, .79, .4], bloom: .12, lamps: 0, paint: 1.65},
  blue: {label: 'Blue hour', hour: 19.5, sun: '#a5afff', sky: '#aebcfc', ground: '#4a6291',
    fog: '#637eac', direct: .65, ambient: 1.25, shadow: .64, angle: [-.66, .44, .61], bloom: .57, lamps: 1, paint: 1.2},
  // A hard low sun with violet shade: strong values and no haze, for the lived-in look.
  // It lights one visible wall of each house and leaves the other in shade.
  clear: {label: 'Clear morning', hour: 9, sun: '#ffe9c2', sky: '#9aa2ff', ground: '#8f7aa8',
    fog: '#c3d9ea', direct: 3.1, ambient: 1.2, shadow: .88, angle: [.72, .5, -.28], bloom: 0, lamps: 0, paint: 0},
};

const midnight = {
  hour: 24, sun: '#94aaff', sky: '#92a4ee', ground: '#495981',
  fog: '#43567b', direct: .42, ambient: 1.02, shadow: .34, bloom: .35, lamps: 1, paint: 1.2,
};
const cycle = [{...midnight, hour: 0}, {...midnight, hour: 4.75}, DREAM_LIGHTS.dawn, DREAM_LIGHTS.opal, DREAM_LIGHTS.blue, midnight];

export function lightingAt(time) {
  const sun = sunlightAt(time);
  const end = cycle.findIndex(preset => preset.hour > sun.hour);
  const from = cycle[end - 1], to = cycle[end];
  const phase = (sun.hour - from.hour) / (to.hour - from.hour);
  const blend = phase * phase * (3 - 2 * phase);
  return {sun, from, to, blend};
}
