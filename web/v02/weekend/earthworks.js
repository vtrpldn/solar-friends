import {elevationVertex} from './elevation.js';
import {terraform,undoTerrainEdit} from './terraform.js';
import {ensureFinances,transact} from './finances.js';
import {HOUR} from './weather.js';
import {buildingMoney} from './procurement-budget.js';
import {brl} from './money.js';

// Moving earth is work. A hired backhoe and its operator cost EARTH_RATE reais per cubic metre moved
// (game tuning). Residents level a small site themselves with hoes and barrows before they build on
// it: DIG_HOURS person-hours per cubic metre dug, from SINAPI composition 93358, hand excavation
// (3.955767 h/m³), https://orcamentor.com/composicao/93358/. Above HAND_LIMIT cubic metres, about two
// working weeks for one person, the village hires the machine if it can pay for it and digs by hand
// if it cannot. Sandbox land is shaped for nothing.
export const EARTH_RATE=6, DIG_HOURS=3.96, HAND_LIMIT=20;
const VERTEX_AREA=4;
const layer=pads=>pads.find(p=>p.terraform)?.vertices||{};

// Cubic metres cut or filled between two terrain layer lists.
export function earthMoved(before,after,seed){
  const old=layer(before);let total=0;
  for(const [key,value] of Object.entries(layer(after))){
    if(old[key]===value)continue;
    const [x,z]=key.split(',').map(Number);
    total+=Math.abs(elevationVertex(x,z,seed,after)-elevationVertex(x,z,seed,before));
  }
  return total*VERTEX_AREA;
}
const priced=(s,volume)=>s.mode==='sandbox'?0:Math.ceil(volume*EARTH_RATE);

// Try a brush stroke on a copy: what it would move and cost. Nothing changes.
export function strokeQuote(s,x,z,tool,radius,level){
  const before=s.terrainPads||[],trial={...s};
  if(!terraform(trial,x,z,tool,radius,level))return null;
  const volume=earthMoved(before,trial.terrainPads,s.elevationSeed);
  return {volume,cost:priced(s,volume),pads:trial.terrainPads};
}
const LEDGER='Earthworks · backhoe hire';
function pay(s,cost,text){
  if(!cost)return;
  transact(s,-cost,'construction',text);
  // The village is paused while the land is shaped. One session is one receipt.
  const [entry,previous]=ensureFinances(s).entries;
  if(text===LEDGER&&previous?.description===LEDGER&&previous.time===entry.time&&previous.amount<0){
    previous.amount=Math.round((previous.amount+entry.amount)*100)/100;
    s.finances.entries.shift();
  }
}
// {error} or {volume, cost, undo}; undo goes on the caller's history.
export function shapeLand(s,x,z,tool,radius,level=null){
  const quote=strokeQuote(s,x,z,tool,radius,level);
  if(!quote)return {error:'No change here. Try open ground away from protected areas.'};
  if(quote.cost>buildingMoney(s)&&quote.cost)return {error:`This stroke needs ${brl(quote.cost)} for the backhoe. Free up savings or use a smaller brush.`};
  const undo={layer:s.terrainPads?.find(p=>p.terraform),cost:quote.cost,time:s.time};
  s.terrainPads=quote.pads;
  pay(s,quote.cost,LEDGER);
  return {...quote,undo};
}
// Undo before any time has passed cancels the work and returns the money. Later the machine has
// been and gone: the ground can still be put back, but the hire is spent.
export function undoShaping(s,history){
  const last=history.at(-1),layers=history.map(h=>h.layer);
  const result=undoTerrainEdit(s,layers);
  let refund=0;
  if(result==='complete'){
    history.pop();
    if(last.cost&&last.time===s.time){refund=last.cost;transact(s,refund,'construction','Earthworks cancelled');}
  }
  return {result,refund};
}

// Camp gear and garden furniture stand on legs and posts cut to the ground, and beds are dug along
// the slope. Nobody levels a site for them.
const ON_LEGS=new Set(['gathering','table-canopy','rain-tent','tarp-stores','covered-stores','camp-kitchen','food-safe','rain-barrel',
  'canvas-tent-teal','canvas-tent-ochre','fire-circle','tool-rack','woodpile','supply-5','picnic-table','garden-bench','clothesline',
  'hammock','wayfinding-sign','wash-station','farm-gate','seedling-bench','streetlight','drying-rack','solar-dryer','apiary',
  'honesty-stall','swap-corner','shared-fridge','own-plots','herb-bed']);
export const needsLevelling=(key,def)=>!ON_LEGS.has(key)&&def.kind!=='garden';

// Levelling a building site. `pad` comes from foundationPad and has not been added yet.
export function gradingQuote(s,pad){
  if(!pad||s.mode==='sandbox')return {volume:0,cost:0,hours:0};
  let cut=0,fill=0;
  for(let x=pad.left;x<=pad.right;x+=2)for(let z=pad.top;z<=pad.bottom;z+=2){
    const rise=(elevationVertex(x,z,s.elevationSeed,s.terrainPads)-pad.height)*VERTEX_AREA;
    if(rise>0)cut+=rise;else fill-=rise;
  }
  // Earth that fills has to be dug somewhere, so the larger of the two is what gets dug.
  const dug=Math.max(cut,fill),volume=cut+fill;
  // Less than a wheelbarrow is raked level while setting out.
  const hours=dug<.1?0:dug*DIG_HOURS,cost=priced(s,volume);
  const quote={volume,dug,cost:0,hours,pad};
  return dug>HAND_LIMIT&&cost<=buildingMoney(s)?{...quote,cost,hours:0}:quote;
}
// The same levelling without the machine, for a village whose money is needed for the materials.
export const byHand=quote=>quote.cost?{...quote,cost:0,hours:quote.dug*DIG_HOURS}:quote;
export const gradingText=({volume,cost,hours})=>cost?`Levelling moves ${Math.round(volume)} m³ of earth by backhoe for ${brl(cost)}`:
  hours>=1?`Levelling by hand · about ${Math.round(hours)} person-hours of digging before building starts`:'';
// Digging still owed on a site, in resident-seconds at one person's pace.
export const digLabour=quote=>quote.hours*HOUR;
export function payGrading(s,quote,name){pay(s,quote.cost,`Levelling the site for ${name}`);}
// A plan that is cancelled before work starts gets its levelling back, and the ground returns to
// its old shape unless a neighbouring foundation now leans on it.
export function refundGrading(s,p,name){
  if(!p.grading)return;
  const {cost,pad}=p.grading;
  if(cost)transact(s,cost,'construction',`Cancelled levelling for ${name}`);
  const same=q=>!q.terraform&&['left','right','top','bottom','height'].every(k=>q[k]===pad[k]);
  const touches=q=>!q.terraform&&!same(q)&&q.left<=pad.right&&q.right>=pad.left&&q.top<=pad.bottom&&q.bottom>=pad.top;
  if(!s.terrainPads.some(touches))s.terrainPads=s.terrainPads.filter(q=>!same(q));
}
export const validGrading=s=>s.projects.every(p=>(p.digging===undefined||Number.isFinite(p.digging)&&p.digging>0)&&(p.grading===undefined||!!p.grading&&p.grading.cost>=0&&Number.isFinite(p.grading.cost)&&
  !!p.grading.pad&&['left','right','top','bottom','height'].every(k=>Number.isFinite(p.grading.pad[k]))));
