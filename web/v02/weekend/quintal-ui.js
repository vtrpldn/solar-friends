import {setWaterPlan} from './community-actions.js';
import {CALCADAO,calcadaoStatus,setCalcadaoReserve,availableWater} from './infrastructure.js';
import {amount} from './amounts.js';
import {DRYING,dryingConditions} from './solar-drying.js';
import {IRRIGATION_POLICIES} from './biological-production.js';

const litres=n=>amount(Math.floor(n))+' L';
const reserves=[0,25,50,100];
const policies=Object.keys(IRRIGATION_POLICIES);

function choices(panel,values,current,select){
  for(const [i,button] of [...panel.querySelectorAll('button')].entries()){
    button.setAttribute('aria-pressed',String(current===values[i]));
    button.onclick=()=>select(values[i]);
  }
}

// This same control also appears in Water & sanitation. Patch live readings
// in place so the player can keep focus while the clock is running.
export function renderFarmWater(panel,sys,id,changed,s){
  const tank=calcadaoStatus(sys,id);
  if(!tank)return;
  if(!panel.firstElementChild)panel.innerHTML=`
    <div class="farm-row"><strong>Farm rainwater</strong><b></b></div>
    <progress aria-label="Farm cistern level" max="${CALCADAO.capacity}"></progress>
    <p></p><div class="farm-row"><strong>Reserve</strong><small></small></div>
    <div class="farm-choice" role="group" aria-label="Reserve as a share of tank capacity">
      <button>0%</button><button>25%</button><button>50%</button><button>Hold all</button>
    </div>`;
  panel.querySelector('b').textContent=litres(tank.stored)+' / '+litres(CALCADAO.capacity);
  panel.querySelector('progress').value=tank.stored;
  panel.querySelector('p').textContent=`${tank.plots} ${tank.plots===1?'plot':'plots'} within ${CALCADAO.radius} cells · ${litres(tank.used)} supplied · ${litres(tank.available)} available`;
  panel.querySelector('small').textContent=tank.reserve===CALCADAO.capacity?'Irrigation paused':litres(tank.reserve)+' target';
  choices(panel,reserves,100*tank.reserve/CALCADAO.capacity,percent=>{
    const litres=CALCADAO.capacity*percent/100;
    if(s){const pending=setWaterPlan(s,id,litres);if(pending){changed(pending);return;}}
    else setCalcadaoReserve(sys,id,litres);
    changed(percent===100?'Cistern still collecting · irrigation paused.':`Cistern reserve set to ${percent}% of capacity.`);
  });
}

function renderGarden(panel,s,p,op,changed){
  if(!panel.firstElementChild)panel.innerHTML=`
    <div class="farm-row"><strong>Soil cover</strong><b></b></div>
    <div class="farm-choice" role="group" aria-label="Prunings at planting">
      <button>Keep mulch</button><button>Collect for compost</button>
    </div>
    <p></p><label>Irrigation <select>${policies.map(k=>`<option value="${k}">${IRRIGATION_POLICIES[k]}</option>`).join('')}</select></label>
    <small></small>`;
  const planted=op?.mulched!==undefined;
  panel.querySelector('b').textContent=planted?'Next planting':'This planting';
  choices(panel,[false,true],!!p.collectPrunings,collect=>{
    p.collectPrunings=collect;
    changed((collect?'Collect prunings for compost':'Keep mulch on the soil')+' from the next planting.');
  });
  panel.querySelector('p').textContent=p.collectPrunings?
    'Up to 4 kg of compostable residues · 80 L/day in dry weather.':
    'Leave residues under the trees to maintain fertility and cut dry-weather demand to 60 L/day.';
  const select=panel.querySelector('select');
  select.value=p.irrigationPolicy||'balanced';
  select.onchange=()=>{changed(setWaterPlan(s,p.id,select.value)||IRRIGATION_POLICIES[select.value]);};
  const sys=s.infrastructure,node=sys.nodes[p.id];
  const supply=availableWater(sys,node)-node.water[0];
  const stock=s.materials.cowpea_seed;
  panel.querySelector('small').textContent=[
    s.mode==='sandbox'?'Unlimited seeds':planted?(op.mulched?'Mulched crop':'Collecting prunings'):stock?`${stock} cowpea packet${stock===1?'':'s'} in stores`:'Borrow cowpea seeds at a Casa de sementes or buy them in Resources.',
    litres(node.water[0])+' in tank',litres(supply)+' shared irrigation water',
  ].join(' · ');
}

export function renderQuintal(panel,s,p,def,recipe,changed){
  const kind=def.kind;
  panel.hidden=!['calcadao','quintal','solar-dryer'].includes(kind)||p.work<def.work||!!p.removal;
  if(panel.hidden)return;
  if(panel.dataset.kind!==kind){panel.replaceChildren();panel.dataset.kind=kind;}
  if(kind==='calcadao')return renderFarmWater(panel,s.infrastructure,p.id,changed,s);
  const op=s.operations?.find(o=>o.site===p.id&&!o.done&&!o.water);
  if(kind==='quintal')return renderGarden(panel,s,p,op,changed);
  const batch=DRYING[op?.recipe||recipe]||DRYING.dry_produce;
  if(!panel.firstElementChild)panel.innerHTML='<strong></strong><p></p>';
  let label=dryingConditions(s).replace('Drying at ','');
  if(s.mode==='sandbox')label='Sandbox · immediate drying';
  else if(op?.returnItems)label='Spoiled ingredients';
  else if(op?.phase==='return')label='Provisions packed';
  else if(op?.ripeAt!==undefined)label='Trays dry';
  else if(op?.phase==='growing')label='On the trays';
  panel.querySelector('strong').textContent=label;
  panel.querySelector('p').textContent=`6 kg → 4 portions · keeps 90 days${s.mode==='sandbox'?'':` · ${batch.sunHours} full-sun hours`}. No electricity needed.`;
}
