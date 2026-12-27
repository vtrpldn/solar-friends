import {elevationVertex} from './elevation.js';
import {MAP_CELLS} from './map-size.js';

// How much harder the ground is to walk than the level. Only a steep hillside counts, and there is
// a single factor for it: a route is straightened within ground of equal cost, so every extra step
// in this table adds corners to every walk. Finer bands, even of a few percent, cost a new village
// a fifth of its building work. Both numbers are game tuning.
const BANDS=[[.25,1],[Infinity,1.6]];
export const STEEPEST=BANDS.at(-1)[1];
export function slopeBand(grade){return BANDS.find(([limit])=>grade<limit)[1];}

// Answers are kept per terrain layer list, so the copies of a village that placement checks make
// share them. Any edit swaps the list, adds to it or takes from it.
const surveys=new WeakMap();
const SIDE=MAP_CELLS+1,START=32-MAP_CELLS/2;
function survey(pads,seed){
  let known=surveys.get(pads);
  if(!known||known.length!==pads.length||known.last!==pads.at(-1)||known.seed!==seed){
    known={length:pads.length,last:pads.at(-1),seed,grades:new Float32Array(SIDE*SIDE).fill(-1)};
    surveys.set(pads,known);
  }
  return known.grades;
}
const LEVEL=[];
// Rise over run across the four metres centred on a map cell.
export function gradeAt(s,x,z){
  const pads=s.terrainPads||LEVEL,seed=s.elevationSeed||0;
  if(!seed&&!pads.length)return 0;
  const i=Math.round(x)-START,j=Math.round(z)-START;
  if(i<0||j<0||i>=SIDE||j>=SIDE)return 0;
  const grades=survey(pads,seed),at=i+j*SIDE;
  if(grades[at]<0){
    const a=(Math.round(x)-32)*2,b=(Math.round(z)-32)*2,h=(x,z)=>elevationVertex(x,z,seed,pads);
    grades[at]=Math.hypot(h(a+2,b)-h(a-2,b),h(a,b+2)-h(a,b-2))/4;
  }
  return grades[at];
}
export const slopeFactor=(s,x,z)=>slopeBand(gradeAt(s,x,z));
// A made road is cut into the hillside, which takes out half the penalty.
export const roadSlopeFactor=(s,x,z)=>1+(slopeFactor(s,x,z)-1)/2;
