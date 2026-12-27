import {fauna} from './fauna.js';
import {CROPS} from './crops.js';

// What a living landscape gives back to the farm. Every figure is the most a crop can gain, on top
// of its ordinary yield, so a village without wildlife harvests what it always did.
// The figures are game tuning. Their order follows how much crops depend on insect visits: squashes
// most, tree fruit a lot, beans and cowpeas a little; maize is wind-pollinated and roots and leaves
// need no pollination. Klein et al. 2007 (Proc. R. Soc. B 274, 303-313) reviews that dependence for
// world crops. Coffee uses De Marco & Coelho 2004 (Biodiversity and Conservation 13, 1245-1255),
// who report 14.6% more on Brazilian farms near forest fragments.
export const POLLINATION={pumpkin:.35,beans:.08,cowpea:.08};
export const FRUIT_SET={fruit:.25,coffee:.15};
// Natural enemies hold down crop pests: up to 8% more from any open bed.
export const PEST_CONTROL=.08;
export const MAX_NATURE_YIELD=id=>(POLLINATION[id]||0)+PEST_CONTROL;
const HUNTERS=new Set(['Insect hunter','Ground hunter','Soil digger']);
const RECENT=48;

const seenLately=(n,test)=>Object.entries(n.records).filter(([id,r])=>test(fauna[id])&&n.slot-r.last<RECENT).length;
// Three kinds of hunter working the land in two days is a full guard.
export const hunterSupport=n=>Math.min(1,seenLately(n,f=>HUNTERS.has(f.role))/3);

const pollen=(s,hive)=>Math.min(1,(s.nature?.pollen||0)+.25*(hive||0));
// Share of a bed's potential yield gained over a complete growing cycle here.
export function bedBonus(s,crop,hive){
  return (POLLINATION[crop]||0)*pollen(s,hive)+PEST_CONTROL*(s.nature?.guard||0);
}
export const fruitBonus=(s,recipe,hive)=>(FRUIT_SET[recipe]||0)*pollen(s,hive);
// Estuaries are nurseries. Fish stocks recover at half pace off a fouled river, and a wooded bank
// brings them back faster than bare ground does.
export const fishRecovery=s=>(.5+.5*(s.nature?.quality??1))*(1+.25*(s.nature?.bank||0));

export function benefitText(s){
  const n=s.nature,percent=x=>Math.round(100*x)+'%';
  if(!n)return [];
  const crops=Object.keys(POLLINATION).map(id=>CROPS[id].name.toLowerCase()+' +'+percent(POLLINATION[id]*pollen(s)));
  return [
    ['Pollinators','Harvests now gain: '+crops.join(', ')+'. Orchards ripen '+percent(fruitBonus(s,'fruit'))+' faster and coffee '+percent(fruitBonus(s,'coffee'))+'.'],
    ['Insect hunters','Frogs, owls, dragonflies and other hunters add '+percent(PEST_CONTROL*(n.guard||0))+' to every open bed, up to '+percent(PEST_CONTROL)+'.'],
  ];
}
