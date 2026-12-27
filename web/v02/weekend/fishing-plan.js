// Which catch residents go out for on their own, and when another would waste food.
import {FISHING,fishStock,netOpen,netOpensIn} from './marine.js';
import {foodSurplus} from './food-planning.js';
import {HOUR} from './weather.js';

// Setting out takes a while, so a crew queues for a tide that is nearly in.
export const NET_LEAD=2*HOUR;
// The net brings home more for the same trip. Between tides, or when the fish
// need time to recover, a line still puts something on the table.
export function pickCatch(s){
  const soon=netOpen(s.time)||netOpensIn(s.time)<=NET_LEAD;
  return soon&&fishStock(s).available>=FISHING.tide_net.output.food?'tide_net':'line_fish';
}
// A crew that tires at sea comes home with nothing. Rowing and hauling cost
// about as much as other work, on top of the 25 energy everyone keeps in hand.
const TRIP_ENERGY=5, WORK_ENERGY=.155;
export function fitForTrip(r,op){
  return r.energy>=25+TRIP_ENERGY+WORK_ENERGY*Math.max(0,FISHING[op.recipe].work-op.work);
}
// When a net is waiting for the tide and nobody has the energy left to haul it,
// the freshest resident with empty hands naps first, so the tide isn't wasted.
export function napForTide(s,r){
  const op=s.operations?.find(o=>!o.done && o.phase!=='return' && o.recipe==='tide_net');
  if(!op || !netOpen(s.time)&&netOpensIn(s.time)>NET_LEAD)return false;
  const crew=s.people.filter(a=>!a.outsideWork && a.action!=='town' && !a.canoe);
  if(crew.some(a=>fitForTrip(a,op) || a.operation===op.id || a.action==='rest'))return false;
  const free=crew.filter(a=>!a.operation && !a.job && !a.cargo && !a.needTask && !a.removalJob);
  return free.length>0 && free.reduce((best,a)=>a.energy>best.energy?a:best)===r;
}
// A standing order must not fish for the compost heap.
export function catchKeeps(s,recipe){
  return (foodSurplus(s).food||0)<FISHING[recipe].output.food;
}
