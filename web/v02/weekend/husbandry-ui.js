import {animalAvailable, ANIMAL_RATIONS, MANURE_CAPACITY, HERD_SIZE, raisingDays, raisingStage, goatsInMilk, daysToKids, daysToMilkChange, headCount, herdOf, rationFor, daysOfCare, pastureStatus, setGrazing} from './animal-care.js';
import {amount, outOf, counted} from './amounts.js';
import {animalCareError, queueAnimalCare} from './asset-upkeep.js';
import {animalProductionDays} from './time-skip-milestones.js';
import {DAY} from './weather.js';
import {BIOLOGY} from './biological-production.js';
import {disabledReason} from './disabled-info.js';
import {growError, shrinkError, hatchError, hatchChicks, kidsError, raiseKids, cancelGrowth, setRanging, fruitInRange, CLUTCH} from './herds.js';
import {askForLatch, strayText} from './goat-escapes.js';
import {brl} from './money.js';
import {pickupFare} from './physical-trade.js';
import {PROCESSES, PROJECTS, MATERIALS, productionBlocker, queueProduction, addAnimals, removeAnimals, animalsInStock} from './simulation.js';
import {productionActivity} from './project-ui.js';

const duration=days=>days<=0?'empty':days<1/24?'<1 h':days<1?Math.floor(days*24)+' h':+days.toFixed(1)+' d';
export const activePen=(s,p,kind)=>s.mode!=='sandbox' && !!ANIMAL_RATIONS[kind] &&
  !p.removal && !!s.infrastructure?.nodes[p.id] && (p.key!=='goat-pasture-empty'||p.stocked);

// Keep controls mounted so care updates don't steal focus or reset scroll.
export function renderHusbandry(panel,s,p,kind,changed){
  panel.hidden=!activePen(s,p,kind);
  if(panel.hidden)return;
  const $=id=>panel.querySelector('#pen-'+id);
  const goats=kind==='goat_pasture',a=p.animalCare,ration=rationFor(p,kind);
  const ready=animalAvailable(p),health=Math.round(p.animalHealth??100);
  const feed=a?.feed??0,water=a?.water??0;
  const days=daysOfCare(p,kind,ration);
  const node=s.infrastructure.nodes[p.id];
  const job=s.upkeep?.jobs.find(j=>j.care&&!j.done&&j.target===p.id);
  const pasture=goats&&pastureStatus(s,p);
  const fodder=goats?pasture.fodderKg:ration.fodder;
  const cleaning=goats?'clean_pasture':'clean_coop';
  const manure=a?.manureKg??0,load=Math.min(Math.floor(manure),PROCESSES[cleaning].output.scraps);
  const animals=goats?'goats':'hens',places=HERD_SIZE[kind]*2;
  $('stock').textContent=headCount(p,kind)+' '+animals;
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
  $('strays').hidden=!p.strays;
  $('strays').textContent=strayText(p);
  if(goats){
    $('gate').textContent=p.latch===true?'Closes by itself':p.latch?'Spring latch at the next feeding':'Latched by hand';
    $('latch').hidden=p.latch===true;
    $('latch').textContent=p.latch?'Cancel the latch':'Fit a spring latch · 1 '+MATERIALS.hardware.name.toLowerCase();
    $('latch').onclick=()=>changed(askForLatch(s,p)||(p.latch?'Whoever feeds the goats next will fit it.':'The gate stays as it is.'));
  }
  $('hens').hidden=goats;
  if(!goats){
    for(const range of [false,true]){
      const button=$(range?'range':'run');
      button.setAttribute('aria-pressed',String(range===!!a?.ranging));
      button.onclick=()=>changed(setRanging(s,p,range) || (range?'The hens range by day.':'The hens stay in the run.'));
    }
    const trees=fruitInRange(s,p,PROJECTS).length;
    $('range-note').textContent='Ranging saves 30% of the feed and enriches the soil of fruit plantings within 16 m ('+
      (trees||'none')+' now). The flock lays 10% fewer eggs and leaves half its manure outside.';
  }
  herdControls();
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
  function raisingText(){
    const left=counted(Math.ceil(a.brood.left),'day')+' of good care',stage=raisingStage(p,kind);
    if(stage==='unborn')return goats?'The next kids stay. They are grown and in milk in about '+left+'.':
      'A hen is sitting on the eggs and not laying. Pullets lay in about '+left+'.';
    return (goats?'Kids':'Chicks')+' growing, grown in about '+left+'. They eat half a ration.'+
      (stage==='nursing'?goats?' Half the milk goes to them.':' Their mother is not laying.':'');
  }
  function herdControls(){
    const n=HERD_SIZE[kind],full=herdOf(p)>1,item=MATERIALS[animals],stocked=animalsInStock(s,kind)>=n;
    const pending=a?.joining||a?.clutch;
    $('places').textContent=headCount(p,kind)+' of '+places+' places';
    $('herd-note').textContent=a?.brood?raisingText():
      a?.joining?n+' more '+animals+' are on order and move in on arrival.':
      a?.clutch?'Residents are leaving eggs in the nest. '+Math.min(ready,CLUTCH)+' of '+CLUTCH+' saved.':
      full?'Full pen. Feed, water and produce are twice those of '+n+' '+animals+'.':
      n+' more '+animals+' double the feed, water and '+(goats?'milk':'eggs')+'. '+(goats
        ? 'Or keep the kids due in '+counted(Math.ceil(daysToKids(a)),'day')+': grown and in milk '+raisingDays(kind)+' days later. They eat half a ration as they grow.'
        : 'Chicks from '+CLUTCH+' eggs lay after '+raisingDays(kind)+' days and eat half a ration as they grow.');
    $('more').hidden=full||!!pending||!!a?.brood;
    action('more',stocked?'Move in '+n+' from stores':'Buy '+n+' · '+brl(item.price+pickupFare(s,animals,MATERIALS)),growError(s,p,kind),
      ()=>addAnimals(s,p)||(p.animalCare.joining?n+' '+animals+' ordered.':n+' '+animals+' moved in.'));
    $('hatch').hidden=full||!!a?.brood||!!a?.joining;
    if(pending){
      $('hatch').hidden=false;
      action('hatch','Cancel','',()=>{
        const ordered=a.joining;
        return cancelGrowth(p)||(ordered?'Plan cancelled. Animals already ordered will go to the stores.':'Plan cancelled. Residents will collect the eggs.');
      });
    }else if(goats)action('hatch','Raise kids',kidsError(s,p),()=>raiseKids(s,p)||'The next kids will stay with the herd.');
    else action('hatch','Hatch chicks',hatchError(s,p),()=>hatchChicks(s,p)||'Residents will save '+CLUTCH+' eggs for a broody hen.');
    $('fewer').hidden=!full;
    action('fewer','Move '+n+' to stores',shrinkError(s,p,kind),()=>removeAnimals(s,p)||n+' '+animals+' moved to the stores. You can sell them in Resources.');
  }
  action('refill',job?'Care queued':'Refill early',animalCareError(s,p,kind),()=>queueAnimalCare(s,p,kind)||'A resident will refill the troughs.');
  const product=goats?' L milk':ready===1?' egg':' eggs';
  $('ready').textContent=ready+product+' ready';
  const next=a&&animalProductionDays(p,ration);
  $('forecast').textContent=ready?'First expires in '+duration((a.lots[0].expires-s.time)/DAY):
    next!=null&&next<=days?'Next '+(goats?'litre':'egg')+' in '+duration(next):'Needs another ration';
  $('season').hidden=!goats;
  if(goats)$('season').textContent=(goatsInMilk(a)>1?'All in milk':'Half in milk, half resting before kidding')+' · changes in '+counted(Math.ceil(daysToMilkChange(a)),'day');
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
