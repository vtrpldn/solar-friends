// Inspired by ASA's Sementes do Semiárido. Exchange terms, labour and
// yields are game estimates. The village borrows from the seed bank a neighbouring
// farm keeps (neighbours.js): its keeper walks the packets over the next morning.
import {CROPS,seedId} from './crops.js';
import {foodChange} from './food-storage.js';
import {putAway} from './stores.js';
import {seedReturn,seedsReturned,bookVisit,FARMS,SEED_FARM} from './neighbours.js';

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

// The seed bank asks one packet more of people who have not yet given a loan back.
// A loan is {due, at?}: packets to return, and when the borrowed ones arrive.
// One open loan per crop, shared across all houses. Removing a building
// cannot erase the village's obligation to the neighbours.
export function validSeedLoans(s){
  const loans=s.seedLoans;
  return loans===undefined || (s.mode!=='sandbox' && loans!==null && typeof loans==='object' && !Array.isArray(loans) &&
    Object.entries(loans).every(([crop,l])=>SEED_CROPS.includes(crop) && l && [BORROW,RETURN].includes(l.due) &&
      (l.at===undefined || Number.isFinite(l.at)) && (l.collect===undefined || l.collect===true)));
}

export function seedExchangeBlocker(s,p,crop,action,api){
  if(s.mode==='sandbox')return 'Sandbox already supplies unlimited planting stock.';
  if(s.stage!=='playing' || p?.key!=='seed-house' || p.removal || !s.projects.includes(p) ||
     p.work<api.projects[p.key].work || !s.infrastructure?.nodes[p.id]?.enabled)
    return 'Choose a completed, open seed house.';
  if(!SEED_CROPS.includes(crop))return 'Choose a crop from the seed house.';
  const loan=s.seedLoans?.[crop],due=loan?.due;
  if(loan?.collect)return 'The packets are set aside for the seed bank to collect in the morning.';
  if(action==='borrow'){
    if(due)return loan.at?'The packets are on their way: they arrive in the morning.':`Return ${due} packets of this crop before borrowing again.`;
    if(api.stored(s)+api.inbound(s)+BORROW>api.capacity(s))return `Leave space for ${BORROW} packets in storage.`;
  }else if(action==='return'){
    if(!due)return 'No packets are owed for this crop.';
    if(loan.at)return 'The borrowed packets have not arrived yet.';
    if(s.materials[seedId(crop)]<due)return `Save ${CROPS[crop].name.toLowerCase()} after harvest to return ${due} packets.`;
  }else return 'Choose whether to borrow or return seeds.';
  return '';
}

export function exchangeSeeds(s,p,crop,action,api){
  const error=seedExchangeBlocker(s,p,crop,action,api);
  if(error)return error;
  const id=seedId(crop);
  if(action==='borrow'){
    const at=bookVisit(s,{kind:'lend',crop,packets:BORROW,site:p.id});
    (s.seedLoans??={})[crop]={due:seedReturn(s),at};
  }else{
    // Set aside now, so nobody plants them before they are fetched.
    const due=s.seedLoans[crop].due;
    foodChange(s,id,-due,undefined,'seed return to '+FARMS[SEED_FARM].name,{preferred:p.id,near:p});
    bookVisit(s,{kind:'collect',crop,packets:due,site:p.id});
    s.seedLoans[crop].collect=true;
  }
  return '';
}
// The seed bank's keeper has reached the seed house: packets change hands.
export function seedVisit(s,visit,projects,say){
  const loan=s.seedLoans?.[visit.crop],name=CROPS[visit.crop].name.toLowerCase(),id=seedId(visit.crop);
  if(!loan)return;
  if(visit.kind==='lend'){
    const p=s.projects.find(p=>p.id===visit.site&&!p.removal);
    foodChange(s,id,visit.packets,undefined,'seed loan from '+FARMS[SEED_FARM].name);
    if(p)putAway(p,projects,id,visit.packets);
    delete loan.at;
    say(s,`Cida from ${FARMS[SEED_FARM].name} brought ${visit.packets} packets of ${name} seed. Give back ${loan.due} after the harvest.`);
  }else{
    delete s.seedLoans[visit.crop];
    seedsReturned(s,name);
    say(s,`Cida collected the ${visit.packets} packets of ${name} seed for the seed bank. That loan is settled.`);
  }
}
