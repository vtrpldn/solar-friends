// Estimate the same plot in the map planner and in the roda. This is a dry
// mature crop at normal spacing. The actual watering ledger is kept separately.
import {amount} from './amounts.js';
import {bedLayout} from './cultivation.js';
import {fieldPlanting} from './field-plan.js';
import {CROPS} from './crops.js';
import {HOUR} from './weather.js';

export function trialSize([w,d]){
 return [Math.max(2,Math.floor(w/2)),d];
}
export function gardenEstimate(s,x,z,size,rotation,plan){
 const beds=bedLayout({key:'field',fieldSize:size});
 const demand=beds.reduce((sum,b,i)=>sum+b.w*b.d*CROPS[fieldPlanting(i,plan,size).crop].water,0);
 const [w,d]=rotation%2?[size[1],size[0]]:size;
 const distance=Math.hypot(x+(w-1)/2-s.stock.x,z+(d-1)/2-s.stock.z);
 const loads=plan.irrigation===false?0:Math.ceil(demand/12);
 const hours=loads*distance*(1/.95+1/.72)/HOUR;
 return {demand:Math.ceil(demand),loads,hours};
}
export const estimateBasis='Mature crop at normal spacing on a dry day. Walking time assumes 12 L per trip straight from camp and back. Pipes, rain, terrain and the actual source change the work.';
export const walkText=value=>!value?'0 h':value<.1?'<0.1 h':value.toFixed(1)+' h';

export function fieldArea(size,beds=bedLayout({key:'field',fieldSize:size})){
 const total=4*size[0]*size[1];
 const cultivated=beds.reduce((sum,b)=>sum+b.w*b.d,0);
 return total+' m² footprint · '+amount(cultivated)+' m² cultivated · '+amount(total-cultivated)+' m² paths and ends';
}
