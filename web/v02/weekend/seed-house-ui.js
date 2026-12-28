import {CROPS,seedId} from './crops.js';
import {SEED_CROPS,BORROW,seedExchangeBlocker,exchangeSeeds} from './seed-house.js';
import {seedReturn,FARMS,SEED_FARM} from './neighbours.js';
import {disabledReason} from './disabled-info.js';
import {PROJECTS,storageCapacity,storedMaterials,inboundStock} from './simulation.js';

const api={projects:PROJECTS,capacity:storageCapacity,stored:storedMaterials,inbound:inboundStock};

function mountExchange(panel){
  panel.innerHTML=`<table aria-label="Village harvest and seed loans">
    <thead><tr><th>Village stock</th><th>kg</th><th>Packets</th><th>Seed bank</th></tr></thead>
    <tbody>${SEED_CROPS.map(crop=>`<tr data-crop="${crop}">
      <th scope="row" title="${CROPS[crop].local}">${CROPS[crop].name}</th>
      <td></td><td></td><td><button type="button"></button></td>
    </tr>`).join('')}</tbody>
  </table>
  <p></p>`;
}

export function renderSeedHouse(panel,s,p,def,changed){
  panel.hidden=def.kind!=='seed-house' || p.work<def.work || !!p.removal || s.mode==='sandbox';
  if(panel.hidden)return;
  if(!panel.firstElementChild)mountExchange(panel);
  const back=seedReturn(s);
  panel.querySelector('p').textContent=`${FARMS[SEED_FARM].name} keeps the district’s seed bank and lends ${BORROW} packets per crop. Cida walks them over the next morning. Save seeds after harvest and give ${back} back.`+(back>BORROW?` Once you have given a loan back, they ask for only ${BORROW}.`:'');
  for(const row of panel.querySelectorAll('tbody tr')){
    const crop=row.dataset.crop, name=CROPS[crop].name;
    const loan=s.seedLoans?.[crop],due=loan?.due;
    const action=due?'return':'borrow';
    const button=row.querySelector('button');
    row.cells[1].textContent=s.materials[crop];
    row.cells[2].textContent=s.materials[seedId(crop)];
    row.classList.toggle('on-loan',!!due);
    button.textContent=loan?.collect?'Set aside':loan?.at?'Arriving':due?`Return ${due}`:`Borrow ${BORROW}`;
    button.setAttribute('aria-label',`${button.textContent} packets · ${name}`);
    const blocked=seedExchangeBlocker(s,p,crop,action,api);
    button.disabled=!!blocked;
    disabledReason(button,blocked);
    button.onclick=()=>changed(exchangeSeeds(s,p,crop,action,api) ||
      (due?`${name} · ${due} packets set aside. Cida collects them in the morning.`:`${name} · Cida brings ${BORROW} packets in the morning. Return ${s.seedLoans[crop].due} after harvest.`));
  }
}
