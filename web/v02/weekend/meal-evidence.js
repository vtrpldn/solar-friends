// The daily account counts servings at the point of consumption. Pantry
// withdrawals, orders and sales have different units and separate counters.
import {HOUR,DAY} from './weather.js';
import {materialMass} from './material-measures.js';
import {CROPS} from './crops.js';
import {TOWN_PLATE,lotGroups,noteMeal,plateOf} from './diet.js';

const foods=[...Object.keys(CROPS),'eggs','milk','food','meals'];
const harvests={
 'gather-wild-fruit':'fruit',fruit:'fruit',bananas:'fruit',quintal_harvest:'fruit',vegetables:'vegetables',
 baby_greens:'vegetables',greenhouse:'vegetables','gather-wild-shellfish':'seafood',
 tide_net:'seafood',line_fish:'seafood',eggs:'eggs',milk:'dairy'
};
const groups=new Set(['staples','pulses','vegetables','fruit','eggs','seafood','meat','dairy','unspecified']);
const validAmount=n=>Number.isFinite(n)&&n>=0;
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const validAmounts=(row,keys)=>object(row)&&Object.entries(row).every(([k,n])=>keys.has(k)&&validAmount(n));
export function validGroups(row){
 return row===undefined||validAmounts(row,groups)&&Math.abs(Object.values(row).reduce((a,b)=>a+b,0)-1)<1e-6;
}
function add(row,key,n){row[key]=(row[key]||0)+n;}

// Share the actual mass of edible inputs across a batch. Previously cooked
// or preserved inputs carry their own breakdown. Groceries and town meals hold
// the mix that sets their price (diet.js). `id` is the output being stored.
export function batchGroups(op,id){
 // A crop is itself, whatever else was picked on the same round.
 if(CROPS[id])return;
 if(Object.hasOwn(harvests,op.recipe))return {[harvests[op.recipe]]:1};
 const shares={};
 let total=0;
 for(const [id,lots] of Object.entries(op.foodInput||{}))for(const lot of lots){
  const mass=materialMass({[id]:lot.n});
  for(const [k,v] of Object.entries(lotGroups(id,lot)))add(shares,k,v*mass);
  total+=mass;
 }
 if(!total||total===shares.unspecified)return;
 // Rounded, so that equal batches keep equal shares and can share a shelf entry.
 for(const k of Object.keys(shares))shares[k]=Math.round(shares[k]/total*1e9)/1e9;
 return shares;
}

export function dining(s){
 return s.dining??={by:{},groups:{},guests:0,donated:0,spoiled:{},sold:{},missed:0};
}
function diner(s,r){
 return dining(s).by[r.id]??={name:r.name||r.id,served:0,away:0,hungryTime:0,missed:0};
}
// Include every resident in the day-end roll, including people who
// never reached a serving and those who left after eating.
export function closeDining(s){
 for(const r of s.people)diner(s,r);
 return dining(s);
}
export function sharedPortion(s,who,meal,lots){
 if(s.mode==='sandbox')return;
 const d=dining(s);
 if(who==='donation'){d.donated++;return;}
 if(!who){d.guests++;return;}
 if(typeof who==='object')diner(s,who).served++;
 for(const [k,v] of Object.entries(plateOf(meal.id,lots)))add(d.groups,k,v);
}
export function awayMeal(s,r){
 if(s.mode==='sandbox')return;
 diner(s,r).away++;
 noteMeal(s,r,TOWN_PLATE);
}
export function saleOfFood(s,id,n){
 if(s.mode!=='sandbox'&&ids.has(id))add(dining(s).sold,id,n);
}
export function spoilage(s,id,n){
 if(s.mode!=='sandbox')add(dining(s).spoiled,id,n);
}
const closings=[8.5,14,20].map(hour=>(hour+15)%24*HOUR);
export function observeAppetite(s,r,dt){
 // Residents working in town receive a separate meal. The simulation
 // already excludes them from decayNeeds. Time in transit is excluded too.
 if(s.mode==='sandbox'||r.canoe||r.action==='town'||r.needs.hunger>=30)return;
 if(r.needs.hunger<15){
  const row=diner(s,r);
  row.hungryTime+=dt;
  if(r.needTask?.kind==='hunger')row.fetching=(row.fetching||0)+dt;
 }
 if(r.needTask?.kind==='hunger'||s.time-(r.lastMealAt??-Infinity)<3*HOUR)return;
 const now=s.time%DAY;
 // A missed sitting is a resident still below the normal meal threshold
 // when breakfast, lunch or supper closes, with no recent meal or pickup.
 for(const close of closings)if(now+1e-7>=close&&now-dt+1e-7<close){
  diner(s,r).missed++;dining(s).missed++;break;
 }
}
const ids=new Set(foods);
export function validDining(d){
 if(d===undefined)return true;
 if(!object(d))return false;
 if(d.kitchen!==undefined&&(typeof d.kitchen!=='string'||d.kitchen.length>240))return false;
 if(!object(d.by)||!validAmounts(d.groups,groups)||!validAmounts(d.sold,ids)||!validAmounts(d.spoiled,ids))return false;
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const people=Object.values(d.by);
 return [d.guests,d.donated,d.missed].every(count)&&people.every(v=>object(v)&&typeof v.name==='string'&&
   [v.served,v.away,v.missed].every(count)&&validAmount(v.hungryTime)&&validAmount(v.fetching??0)&&(v.fetching??0)<=v.hungryTime+1e-6)&&
   d.missed===people.reduce((n,v)=>n+v.missed,0);
}
