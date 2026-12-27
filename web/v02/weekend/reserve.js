import {nodeIndex} from './wild-land.js';
export const cropTank=n=>['field','garden','greenhouse','orchard','grove','quintal','coffee'].includes(n?.kind);
const usable=n=>n.enabled!==false&&!cropTank(n)&&!['wetland','coop','goat_pasture'].includes(n.kind)&&n.water[0]>=.5;
export const householdWater=s=>!s.infrastructure?.nodes?0:nodeIndex(s.infrastructure).live.reduce((v,n)=>v+(usable(n)?n.water[0]:0),0);
export function irrigationLimit(s,source,to){
 if(!s.commons||!cropTank(to)||!source||!usable(source))return Infinity;
 const available=householdWater(s)-s.commons.rules.reserve;
 return Math.max(0,available<source.water[0]&&source.water[0]-available<.5?source.water[0]-.5:available);
}
