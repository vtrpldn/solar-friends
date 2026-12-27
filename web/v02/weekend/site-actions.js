// Small jobs placed explicitly by the player. They use the ordinary production
// pipeline, including shelf pickups, perishability, breaks and return trips.
export const SITE_ACTIONS={
  porch_cord:{
    name:'Braid fibre cord',kind:'home',motion:'braid',work:145,
    input:{fibre:2},output:{rope:1},loss:'Short fibres and frayed ends',
  },
  split_logs:{
    name:'Split logs for fuel',kind:'woodpile',motion:'split',work:70,
    input:{logs:1},output:{fuel:2,offcuts:1},loss:'Bark and loose chips',
  },
  trim_boards:{
    name:'Saw usable planks from salvaged wood',kind:'shed',motion:'saw',work:115,
    input:{reclaimed:3},output:{planks:2,offcuts:1,dust:1},loss:'Trimmings',
  },
  crate_slats:{
    name:'Build a slatted produce crate',kind:'warehouse',motion:'hammer',work:130,
    input:{offcuts:2,hardware:1},output:{'produce-crates':1,offcuts:1},loss:'Fastener waste and splinters',
  },
  bind_basket:{
    name:'Weave a harvest basket',kind:'covered-storage',motion:'weave',work:270,
    input:{strips:2},output:{'harvest-basket':1},loss:'Trimmed bamboo strips',
  },
  fit_hoes:{
    name:'Fit handles to garden tools',kind:'tool-rack',motion:'tighten',work:90,
    input:{handles:2,tool_heads:1},output:{'garden-tools':1},loss:'Fitting waste',
  },
  pumpkin_pot:{
    name:'Cook pumpkin and bean stew',kind:'kitchen',motion:'stir',work:55,water:2,
    input:{pumpkin:2,beans:2},output:{meals:4,scraps:1},loss:'Cooking evaporation',
  },
  camp_pot:{
    name:'Cook corn and cowpeas over firewood',kind:'camp-kitchen',motion:'stir',work:80,
    input:{corn:2,cowpea:2,logs:1},output:{meals:4},loss:'Burnt firewood',
  },
};

export function siteMotion(recipe,id,work=0){
  const motions=recipe?.craft?.motions;
  if(motions)return motions[Math.min(motions.length-1,Math.floor(work/recipe.work*motions.length))];
  if(recipe?.motion)return recipe.motion;
  if(recipe?.equipmentRepair || recipe?.installation || id==='solar_upgrade')return 'tighten';
  if(['kitchen','camp-kitchen'].includes(recipe?.kind) && recipe.output?.meals)return 'stir';
  if(['saw_timber','saw_planks','reclaim','turn','beam'].includes(id))return 'saw';
  if(['frames','craft_produce-crates','furnish','openings'].includes(id))return 'hammer';
  if(id==='twist')return 'braid';
  if(['basketry','craft_harvest-basket'].includes(id))return 'weave';
  if(['tools_local','craft_garden-tools'].includes(id))return 'tighten';
}
