// Inspired by ASA's Sementes do Semiárido. Exchange terms, labour and
// yields are game estimates. The village borrows from neighbouring growers.
import {CROPS,seedId} from './crops.js';
import {foodChange} from './food-storage.js';
import {putAway} from './stores.js';
import {seedReturn} from './goodwill.js';

export const SEED_CROPS=['beans','cowpea','corn','pumpkin'];
export const BORROW=2, RETURN=3;
export const SEED_SAVING=Object.fromEntries(SEED_CROPS.map(crop=>{
  const pumpkin=crop==='pumpkin';
  const kg=pumpkin?5:2;
  // The dry packets go straight back into cultivation. Pods, cobs and
  // skins go to the compost heap. Keep the pumpkin flesh for the kitchen.
  return ['save_'+crop,{
    name:`Save ${CROPS[crop].name.toLowerCase()} · ${kg} kg → 4 packets`,
    kind:'seed-house',work:pumpkin?55:40,
    input:{[crop]:kg},
    output:{[seedId(crop)]:4,scraps:1,...(pumpkin?{food:3}:{})},
  }];
}));
export const SEED_SINKS=Object.fromEntries(Object.keys(SEED_SAVING).map(id=>[id,'Moisture lost during seed drying']));

// Neighbours who trust the village ask for no extra packet back (goodwill.js).
// One open loan per crop, shared across all houses. Removing a building
// cannot erase the village's obligation to the neighbours.
export function validSeedLoans(s){
  const loans=s.seedLoans;
  return loans===undefined || (s.mode!=='sandbox' && loans!==null && typeof loans==='object' && !Array.isArray(loans) &&
    Object.entries(loans).every(([crop,n])=>SEED_CROPS.includes(crop) && [BORROW,RETURN].includes(n)));
}

export function seedExchangeBlocker(s,p,crop,action,api){
  if(s.mode==='sandbox')return 'Sandbox already supplies unlimited planting stock.';
  if(s.stage!=='playing' || p?.key!=='seed-house' || p.removal || !s.projects.includes(p) ||
     p.work<api.projects[p.key].work || !s.infrastructure?.nodes[p.id]?.enabled)
    return 'Choose a completed, open seed house.';
  if(!SEED_CROPS.includes(crop))return 'Choose a crop from the seed house.';
  const due=s.seedLoans?.[crop];
  if(action==='borrow'){
    if(due)return `Return ${due} packets of this crop before borrowing again.`;
    if(!seedReturn(s))return 'The neighbours will not lend seeds at this goodwill. Return a day of work or host a festa first.';
    if(api.stored(s)+api.inbound(s)+BORROW>api.capacity(s))return `Leave space for ${BORROW} packets in storage.`;
  }else if(action==='return'){
    if(!due)return 'No packets are owed for this crop.';
    if(s.materials[seedId(crop)]<due)return `Save ${CROPS[crop].name.toLowerCase()} after harvest to return ${due} packets.`;
  }else return 'Choose whether to borrow or return seeds.';
  return '';
}

export function exchangeSeeds(s,p,crop,action,api){
  const error=seedExchangeBlocker(s,p,crop,action,api);
  if(error)return error;
  const id=seedId(crop);
  if(action==='borrow'){
    foodChange(s,id,BORROW,undefined,'seed loan from neighbours');
    putAway(p,api.projects,id,BORROW);
    (s.seedLoans??={})[crop]=seedReturn(s);
  }else{
    foodChange(s,id,-s.seedLoans[crop],undefined,'seed return to neighbours',{preferred:p.id,near:p});
    delete s.seedLoans[crop];
  }
  return '';
}
