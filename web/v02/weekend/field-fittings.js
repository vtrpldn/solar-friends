// Clay pots, trellises and drainpipes made in the village, fitted bed by bed.
// Each is fitted once and stays in the bed through later crops.
export const FITTINGS={
  ollas:{action:'fit_ollas',name:'Irrigation pots',effect:'Beds need 20% less water.',m2:2.4},
  pipes:{action:'fit_pipes',name:'Clay drainpipes',effect:'Water reaches the roots below ground. Beds need 12% less.',m2:4.8},
  trellis:{action:'fit_trellis',name:'Trellises',effect:'Cowpeas and pumpkins climb and yield 15% more.',m2:2.4},
};
export const FIT_ACTIONS=Object.fromEntries(Object.entries(FITTINGS).map(([id,f])=>[f.action,id]));
const CLIMBERS=new Set(['cowpea','pumpkin']);
const TRELLIS_YIELD=1.15;
const makers={ollas:'kiln',pipes:'kiln',trellis:'weaving'};

export const fittingUnits=(b,id)=>Math.max(1,Math.ceil(b.w*b.d/FITTINGS[id].m2-1e-9));
export const fitted=(b,id)=>!!b.fittings?.includes(id);
// Gardens planned with the older kit already have pots throughout.
const oldKit=p=>p.key==='garden'&&!!p.billOfMaterials?.ollas;
export const waterFactor=(p,b)=>(fitted(b,'ollas')||oldKit(p)?.8:1)*(fitted(b,'pipes')?.88:1);
export const supportFactor=b=>b.supported?TRELLIS_YIELD:1;
export const MAX_SUPPORT=TRELLIS_YIELD;
// Climbers use a trellis from sowing, so one added mid-crop helps the next.
export function plantOnTrellis(b){
  if(fitted(b,'trellis')&&CLIMBERS.has(b.crop))b.supported=true;
  else delete b.supported;
}
export function fitError(b,action){
  const id=FIT_ACTIONS[action];
  if(fitted(b,id))return FITTINGS[id].name+' are already fitted here.';
  if(['planted','harvestable','failed'].includes(b.stage))return 'Fit this bed after the harvest.';
  return '';
}
export const fitSpec=(b,action)=>({input:{[FIT_ACTIONS[action]]:fittingUnits(b,FIT_ACTIONS[action])},work:Math.ceil(b.w*b.d*7)});
export function finishFitting(b,action){(b.fittings??=[]).push(FIT_ACTIONS[action]);}

export const wantsFitting=(p,id)=>!!p.fittings?.includes(id);
export function setFitting(p,id,on){
  if(!FITTINGS[id]||!p.cultivation)return;
  const wanted=new Set(p.fittings||[]);
  if(on)wanted.add(id);else wanted.delete(id);
  if(wanted.size)p.fittings=[...wanted];else delete p.fittings;
}
export function nextFitting(p,b,count){
  for(const id of p.fittings||[]){
    if(fitError(b,FITTINGS[id].action))continue;
    if((count(id)||0)>=fittingUnits(b,id))return FITTINGS[id].action;
  }
  return null;
}
export function fittingsNeeded(p,busyBeds=new Set()){
  const need={};
  for(const id of p.fittings||[])for(const b of p.cultivation?.beds||[])
    if(!fitted(b,id)&&!busyBeds.has(b.id))need[id]=(need[id]||0)+fittingUnits(b,id);
  return need;
}
// Everything the fields still want, for the workshops to make.
export function fittingDemand(s,sites){
  const total={};
  for(const p of sites){
    if(!p.fittings||!p.cultivation)continue;
    const busy=new Set((s.operations||[]).filter(o=>!o.done&&o.site===p.id&&FIT_ACTIONS[o.farm?.action]).map(o=>o.farm.bed));
    for(const [id,n] of Object.entries(fittingsNeeded(p,busy)))total[id]=(total[id]||0)+n;
  }
  return total;
}
export const madeHere=(id,sites,defs)=>sites.some(p=>!p.removal&&defs[p.key].kind===makers[id]&&p.work>=defs[p.key].work);
export function fittedItems(beds){
  const items={};
  for(const b of beds||[])for(const id of b.fittings||[])items[id]=(items[id]||0)+fittingUnits(b,id);
  return items;
}
export function validFittings(p){
  const valid=list=>list===undefined||Array.isArray(list)&&list.length>0&&new Set(list).size===list.length&&list.every(id=>Object.hasOwn(FITTINGS,id));
  return valid(p.fittings)&&(p.fittings===undefined||!!p.cultivation)&&
    (p.cultivation?.beds||[]).every(b=>valid(b.fittings)&&(b.supported===undefined||b.supported===true));
}
