import {animalAvailable, ANIMAL_RATIONS, MANURE_CAPACITY, pastureStatus, setGrazing} from './animal-care.js';
import {amount, outOf} from './amounts.js';
import {animalCareError, queueAnimalCare} from './asset-upkeep.js';
import {animalProductionDays} from './time-skip-milestones.js';
import {DAY} from './weather.js';
import {BIOLOGY} from './biological-production.js';
import {disabledReason} from './disabled-info.js';
import {PROCESSES, productionBlocker, queueProduction} from './simulation.js';
import {productionActivity} from './project-ui.js';

const duration=days=>days<=0?'empty':days<1/24?'<1 h':days<1?Math.floor(days*24)+' h':+days.toFixed(1)+' d';
export const activePen=(s,p,kind)=>s.mode!=='sandbox' && !!ANIMAL_RATIONS[kind] &&
  !p.removal && !!s.infrastructure?.nodes[p.id] && (p.key!=='goat-pasture-empty'||p.stocked);

// Keep controls mounted so care updates don't steal focus or reset scroll.
export function renderHusbandry(panel,s,p,kind,changed){
  panel.hidden=!activePen(s,p,kind);
  if(panel.hidden)return;
  const $=id=>panel.querySelector('#pen-'+id);
  const goats=kind==='goat_pasture',a=p.animalCare,ration=ANIMAL_RATIONS[kind];
  const ready=animalAvailable(p),health=Math.round(p.animalHealth??100);
  const feed=a?.feed??0,water=a?.water??0;
  const days=ration.days*Math.min(feed/ration.fodder,water/ration.water);
  const node=s.infrastructure.nodes[p.id];
  const job=s.upkeep?.jobs.find(j=>j.care&&!j.done&&j.target===p.id);
  const pasture=goats&&pastureStatus(s,p);
  const fodder=goats?pasture.fodderKg:ration.fodder;
  const cleaning=goats?'clean_pasture':'clean_coop';
  const manure=a?.manureKg??0,load=Math.min(Math.floor(manure),PROCESSES[cleaning].output.scraps);
  const title=goats?'2 goats':'3 hens';
  $('stock').textContent=title;
  $('health').textContent=health+'% health';
  $('health').classList.toggle('low',health<70);
  $('time').textContent=days>0?duration(days)+' left':'Care needed';
  $('time').classList.toggle('low',days<.25);
  function gauge(id,n,max,unit,digits=1){
    $(id).textContent=amount(n,digits)+' '+unit;
    $(id+'-level').value=Math.min(1,n/max);
  }
  gauge('feed',feed,ration.fodder*2,'kg',2);
  gauge('water',water,ration.water*2,'L');
  $('pasture').hidden=!goats;
  if(goats){
    gauge('grass',pasture.grassKg,pasture.capacityKg,'kg');
    for(const grazing of [false,true]){
      const button=$(grazing?'graze':'rest');
      button.setAttribute('aria-pressed',String(grazing===pasture.grazing));
      button.onclick=()=>changed(setGrazing(s,p,grazing) || (grazing?'Goats can graze when 1 kg of grass is available.':'Pasture resting. Residents use stored fodder.'));
    }
    const rate=pasture.growthKgPerDay;
    $('rate').textContent=pasture.grassKg>=pasture.capacityKg?'Fully grown':rate>0?'+'+amount(rate,2)+' kg/day':'Waiting for rain';
    $('grass-note').textContent=pasture.grazing
      ? 'Goats eat 1 kg of grass per visit when available. Otherwise they get a full stored ration.'
      : 'Resting grows grass twice as fast. Grazing can save 1 kg of fodder per visit.';
  }
  $('ration').textContent=(job?.partsPaid?'Reserved':'Next visit')+' · '+fodder+' kg fodder'+(fodder<ration.fodder?' + 1 kg grass':'')+' · '+ration.water+' L water';
  $('reserves').textContent=s.materials.fodder+' kg in stores · '+amount(node.water[0])+' L in tank';
  const waiting=job && !job.partsPaid && s.materials.fodder<fodder;
  $('care').textContent=waiting?'Waiting for fodder. Gather forage, prepare corn feed or buy fodder.':
    job && !job.waterPaid && node.water[0]<ration.water?'Waiting for water delivery.':
    job?job.status||'A resident will bring the ration.':'Refill at six hours left or before nightfall.';
  $('care').classList.toggle('low',!!waiting);
  function action(id,label,error,run){
    const button=$(id);
    button.textContent=label;
    button.disabled=!!error;
    disabledReason(button,error);
    button.onclick=()=>changed(run());
  }
  action('refill',job?'Care queued':'Refill early',animalCareError(s,p,kind),()=>queueAnimalCare(s,p,kind)||'A resident will refill the troughs.');
  const product=goats?' L milk':ready===1?' egg':' eggs';
  $('ready').textContent=ready+product+' ready';
  const next=a&&animalProductionDays(p,ration);
  $('forecast').textContent=ready?'First expires in '+duration((a.lots[0].expires-s.time)/DAY):
    next!=null&&next<=days?'Next '+(goats?'litre':'egg')+' in '+duration(next):'Needs another ration';
  $('manure').textContent=outOf(manure,MANURE_CAPACITY,'kg');
  const activity=productionActivity(s,p,PROCESSES);
  $('activity').hidden=!activity;
  $('activity').textContent=activity?.detail||'';
  $('work').hidden=!!activity;
  const blocked=!node.enabled?'Switch the building on to resume work.':'';
  action('collect',goats?'Milk goats':'Collect eggs',blocked||(!ready?'Nothing ready to collect yet.':productionBlocker(s,p.id,ration.product)),
    ()=>queueProduction(s,p.id,ration.product)||'Collection queued.');
  action('clean',load?'Clean · '+load+' kg':'Clean pen',blocked||productionBlocker(s,p.id,cleaning),
    ()=>queueProduction(s,p.id,cleaning)||'A resident will carry manure to the heap.');
  const bin=PROCESSES.compost;
  $('heap').textContent='Residents clean at '+bin.input.scraps+' kg if a compost station is available. Each batch makes '+bin.output.compost+' kg in '+BIOLOGY.compost.days+' days.';
}
