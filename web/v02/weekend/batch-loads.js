import {materialMass} from './material-measures.js';

// How many recipe batches one site holds at a time. Recipe quantities and
// waits come from the calibrated references and never change here: a yard
// simply has room for more than one moulding bench can fill in an hour.
// A 24 m² yard, bricks on edge with air between them, takes about 240.
export const LOADS={
  sun_adobe:20,roof_adobe:10,compress:20,
  preserve_poles:4,season:8,
  fibres:6,biomass:4,air_clay:8,briquettes:4,
  // A bench holds about a day of one resident's work.
  sift:8,mould:8,ram:5,plaster_mix:8,wash:6,shape:3,
  walls:20,tiles:8,
  split:4,panels_woven:3,
  carbon:3,mature:3,mulch:3,
};
export const loadSize=recipe=>LOADS[recipe]||1;
// Moulds go back on the shelf after use, so one set serves the whole load.
const REUSED=new Set(['formwork']);
const scale=(items,n)=>Object.fromEntries(Object.entries(items).map(([id,q])=>[id,REUSED.has(id)?q:q*n]));
const cache=new Map();
// Water stays per batch: residents add it as the work reaches each one.
export function loadedRecipe(id,recipe,load=1){
  if(!recipe||load<=1)return recipe;
  const key=id+':'+load,known=cache.get(key);
  if(known?.recipe===recipe)return known.result;
  const result={...recipe,input:scale(recipe.input,load),output:scale(recipe.output,load),work:recipe.work*load};
  cache.set(key,{recipe,result});
  return result;
}
// The most batches the stores can fill, up to the site's room.
export function fillableLoad(id,recipe,count,limit=Infinity){
  let n=Math.min(loadSize(id),limit);
  for(const [item,q] of Object.entries(recipe.input))
    if(!REUSED.has(item))n=Math.min(n,Math.floor((count(item)||0)/q));
  return Math.max(1,n);
}
// A bigger load moves by handcart, over several trips each way.
export const CART_KG=80,CART={kg:CART_KG,m3:.32};
export const extraTrips=(input,load)=>load>1?Math.max(0,Math.ceil(materialMass(input)/CART_KG)-1):0;
export function nextTrip(op){
  if(!op.trips)return false;
  op.trips--;
  op.phase='pickup';
  op.pickups=[op.shelf||0];
  delete op.inputsDelivered;
  return true;
}
// Resident work reaches the next batch: it needs its own water.
export function needsMoreWater(op,recipe,active){
  if(!recipe.water||!(op.load>1))return false;
  const due=Math.min(op.load,1+Math.floor(op.work/(recipe.work*active)*op.load));
  if(due<=(op.watered||1))return false;
  op.watered=(op.watered||1)+1;
  op.waterPaid=false;
  return true;
}
export function validLoads(s){
  return (s.operations||[]).every(o=>
    (o.load===undefined||Number.isInteger(o.load)&&o.load>1&&o.load<=loadSize(o.recipe))&&
    (o.trips===undefined||o.load>1&&Number.isInteger(o.trips)&&o.trips>=0&&o.trips<10000)&&
    (o.shelf===undefined||o.load>1&&Number.isInteger(o.shelf)&&o.shelf>=0)&&
    (o.watered===undefined||o.load>1&&Number.isInteger(o.watered)&&o.watered>=1&&o.watered<=o.load));
}
