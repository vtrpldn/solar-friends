import {nearCoast,shoreZ} from './coast-layout.js';
import {terrainNoise} from './terrain-noise.js';
import { landParameters } from "./land-layout.js";
import {settingsFor} from './world-settings.js';
// Reshape the perennial channel along the north–south watershed.
// Sample once per metre so pathfinding never scans the user's brush history.
const channels=new WeakMap();
function channel(settings,z,source){
  let profile=channels.get(settings);
  if(profile===undefined){
    const strokes=settings.sculpt?.filter(p=>p[2]>1);
    profile=strokes?.length?Array.from({length:257},(_,i)=>{
      let offset=0,mix=0,pool=0;
      for(const [x,at,tool] of strokes){
        const distance=Math.abs(i-128-at);
        if(tool===3){
          pool=Math.max(pool,12*Math.max(0,1-(distance/27)**2)**2);
        }else{
          const w=Math.max(0,1-(distance/53)**2)**2;
          offset+=Math.max(-98,Math.min(-44,x))*w;
          mix+=w;
        }
      }
      const weight=Math.min(1,mix);
      return {offset:mix?offset*weight/mix:0,weight,pool};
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
  return source+channel(settingsFor(seed),z,source);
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
  return (
    p.width + channel(settingsFor(seed),z) + 3.6*mouth*mouth +
    0.6 * terrainNoise(z/18,4.2,seed^0xa83f) +
    0.8 * terrainNoise(z/47,9.1,seed^0x734a)
  );
}
export function riverBankAt(column, row, margin = 0, seed = 0) {
  const z = (row - 32) * 2,
    x = (column - 32) * 2;
  return (
    Math.abs(x - riverCenter(z, seed)) <= riverWidth(z, seed) + 1.9 + margin
  );
}
export function riverAccess(seed = 0) {
  if (!seed) return { x: 22, z: 32 };
  return {
    x: Math.ceil(32 + (riverCenter(0, seed) + riverWidth(0, seed) + 3) / 2),
    z: 32,
  };
}
