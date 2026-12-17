import {nearCoast,shoreZ} from './coast-layout.js';
import {terrainNoise} from './terrain-noise.js';
import { landParameters } from "./land-layout.js";
import {settingsFor} from './world-settings.js';
// Reshape the perennial channel along the north–south watershed.
// Sample once per metre so pathfinding never scans the user's brush history.
export const BEND_MIN=-98, BEND_MAX=-32;
const channels=new WeakMap();
function naturalWidth(z,seed,base){
  return base + .6*terrainNoise(z/18,4.2,seed^0xa83f) + .8*terrainNoise(z/47,9.1,seed^0x734a);
}
function channel(seed,z,source){
  const settings=settingsFor(seed);
  let profile=channels.get(settings);
  if(profile===undefined){
    const strokes=settings.sculpt?.filter(p=>p[2]>1);
    profile=strokes?.length?Array.from({length:257},(_,i)=>{
      let offset=0,mix=0,pool=0;
      const floor=Math.min(0,1.5-naturalWidth(i-128,seed,landParameters(seed).width));
      // Apply edits in order. Moving a reach again replaces its previous
      // target at the grab point, with a smooth transition on either side.
      for(const [x,at,tool,radius] of strokes){
        const distance=Math.abs(i-128-at);
        const w=Math.max(0,1-(distance/(radius??(tool===2?53:27)))**2)**2;
        if(!w)continue;
        if(tool===2||tool===5){
          offset*=1-w;
          mix*=1-w;
          if(tool===2){
            offset+=Math.max(BEND_MIN,Math.min(BEND_MAX,x))*w;
            mix+=w;
          }else pool*=1-w;
        }else{
          const amount=radius===undefined?12:x;
          pool=Math.max(floor,Math.min(12,pool+w*amount*(tool===3?1:-1)));
        }
      }
      return {offset,weight:mix,pool};
    }):null;
    channels.set(settings,profile);
  }
  if(!profile)return 0;
  const t=Math.min(256,Math.max(0,z+128)),i=Math.min(255,Math.floor(t));
  const delta=p=>source===undefined?p.pool:p.offset-source*p.weight;
  return (1-t+i)*delta(profile[i])+(t-i)*delta(profile[i+1]);
}
export function riverCenter(z, seed = 0) {
  if (!seed) return -31 + 5 * Math.sin(z * 0.07) + 1.8 * Math.sin(z * 0.14);
  const p = landParameters(seed);
  const source=(
    p.offset +
    p.bend * (terrainNoise(z/62,3.7,seed^0x39af)*2-1) +
    2*(terrainNoise(z/23,8.2,seed^0x715b)*2-1)
  );
  return source+channel(seed,z,source);
}
export function riverWidth(z, seed = 0) {
  if (!seed)
    return (
      2.5 + 0.65 * Math.sin(z * 0.11) + 1.3 * Math.exp(-(((z - 13) / 9) ** 2))
    );
  const p = landParameters(seed);
  // Flare the last bend into a single estuary shared by the map and mesh.
  const mouth = nearCoast(z+13,seed)
    ? Math.max(0,Math.min(1,(z-shoreZ(riverCenter(z,seed),seed)+13)/17)) : 0;
  const width=naturalWidth(z,seed,p.width);
  const adjustment=channel(seed,z);
  return Math.max(Math.min(width,1.5),width+adjustment)+3.6*mouth*mouth;
}
export function riverBankAt(column, row, margin = 0, seed = 0) {
  const z = (row - 32) * 2,
    x = (column - 32) * 2;
  return (
    Math.abs(x - riverCenter(z, seed)) <= riverWidth(z, seed) + 1.9 + margin
  );
}
const accesses = new Map();
export function riverAccess(seed = 0) {
  if (!seed) return { x: 22, z: 32 };
  // Asked for every tick; the answer only moves with the land's parameters.
  const land = landParameters(seed), known = accesses.get(seed);
  if (known?.land === land) return { x: known.x, z: 32 };
  const x = Math.ceil(32 + (riverCenter(0, seed) + riverWidth(0, seed) + 3) / 2);
  if (accesses.size > 64) accesses.clear();
  accesses.set(seed, {land, x});
  return { x, z: 32 };
}
