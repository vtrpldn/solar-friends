import {housingCoverage} from './housing-coverage.js';
import {provisions,outlook} from './recovery-options.js';
import {basicNeeds,waterReserve} from './basic-needs.js';
import {calendar} from './weather.js';
import {eventSites} from './village-life.js';
import {brl} from './money.js';
import {goalChapter,goalList} from './goals-ui.js';

const day=t=>calendar(t).absoluteDay+1;
const decimal=n=>Number(n.toFixed(2));
export function register(s,filter=''){
  const j=s.fieldNotes;
  if(!j)return ['Observations will begin when time moves.'];
  const rows=['Observations since Day '+day(j.since)+'. Only complete recorded days are compared.'];
  if(!filter||filter==='habitat'){
    for(const [k,r] of Object.entries(s.nature?.reaches||{})){
      if(r.load||r.clean<.99)rows.push('River rows '+(k*8)+'–'+(k*8+7)+' · bank cover '+Math.round(100*r.buffer)+'% · cleanliness '+Math.round(100*r.clean)+'% · aquatic health '+Math.round(100*r.quality)+'%. Restore banks near manure runoff. Dirty intakes need extra pump power or more trips.');
    }
    for(const pit of Object.values(s.disposal||{}))rows.push('Covered pit at '+pit.x+', '+pit.z+' · '+decimal(pit.litres)+' / '+pit.capacity+' L · replacement from Day '+(day(pit.since)+90));
  }
  for(const key of Object.keys(s.goals?.archived||{}))rows.push('Historical award · '+key+' · previous evidence unverified.');
  if(j.camp!==undefined&&!j.entries.some(e=>e.kind==='arrival'&&!e.people.length))rows.push('Day '+day(j.camp)+' · Camp established.');
  if(j.orchard!==undefined&&!j.entries.some(e=>e.kind==='orchard'))rows.push('Day '+day(j.orchard)+' · First recorded orchard delivery.');
  if(s.mode==='sandbox')rows.push('Sandbox has unlimited supplies. Meal coverage, imports and household costs cannot measure self-sufficiency here.');
  const days=j.days.filter(d=>d.day>=day(j.since));
  if(days.length){
    const food=days.slice(-30), end=days.at(-1), first=days.at(-90)??days[0];
    const sum=(items,key)=>decimal(items.reduce((a,d)=>a+d[key],0));
    if(s.mode!=='sandbox'&&(!filter||filter==='food'))rows.push(food.length+' days · '+sum(food,'meals')+' individual pantry meals, excluding group meals · '+sum(food,'imports')+' food units received from town across ingredients and prepared foods. '+food.filter(d=>d.hungry).length+' days with acute hunger at home. '+food.filter(d=>d.food>=3*d.people).length+' nights with a day’s portions in store.');
    if(!filter||filter==='food'){
      for(const n of [7,28]){
        const observed=days.slice(-n),diet={};
        for(const d of observed)for(const [key,value] of Object.entries(d.diet||{}))diet[key]=(diet[key]||0)+value;
        rows.push(observed.length+' of '+n+' days · resident servings including shared meals · '+(Object.entries(diet).map(([k,v])=>decimal(v)+' '+k).join(', ')||'no origins recorded')+' · '+decimal(sum(observed.map(d=>({v:d.hungryTime||0})),'v')*24/3200)+' h with someone acutely hungry.');
      }
    }
    if(end.day>first.day){
      if(!filter||filter==='power')for(const count of [7,28]){
        const readings=days.slice(-count-1),base=readings[0];
        if(readings.length!==count+1||end.day-base.day!==count||readings.slice(1).some(r=>!r.complete))continue;
        const used=end.used-base.used,local=Math.max(0,used-(end.grid-base.grid));
        rows.push(count+' days · '+(used>0?decimal(local)+' of '+decimal(used)+' kWh supplied locally ('+decimal(100*local/used)+'%)':'No local load recorded')+' · '+decimal(end.generated-base.generated)+' kWh generated · '+(base.curtailed==null?'Curtailment unavailable':decimal(end.curtailed-base.curtailed)+' kWh curtailed')+' · '+readings.slice(1).filter(r=>r.unmet).length+' days with unmet demand.');
      }
      if(!filter||filter==='power')rows.push('Over '+(end.day-first.day)+' days · '+decimal(end.grid-first.grid)+' kWh imported, '+decimal(end.generated-first.generated)+' kWh generated locally, '+decimal(end.used-first.used)+' kWh consumed. Storage and losses affect totals. '+days.slice(-90).slice(1).filter(d=>d.unmet).length+' days with power shortages.');
      if(!filter||filter==='habitat')rows.push('Largest connected patch · '+first.cover+' → '+end.cover+' trees. Field and orchard deliveries · '+sum(days.slice(-90).slice(1),'harvest')+' kg.');
    }
    const ledger=s.finances;
    if(ledger?.daily&&(!filter||filter==='income')){
      const start=Math.max(day(ledger.dailySince??ledger.since),j.day-28);
      const sums={};
      for(const d of ledger.daily)if(d.day>=start&&d.day<j.day)
        for(const [k,v] of Object.entries(d.categories))sums[k]=(sums[k]||0)+v;
      const cost=Object.entries(sums).reduce((n,[k,v])=>['construction','freight'].includes(k)?n:n+Math.max(0,-v),0);
      if(start<j.day)rows.push((j.day-start)+' days · wages '+brl((sums.outsideWork||0)/100)+' · sales '+brl((sums.sales||0)/100)+' · net operating costs '+brl(cost/100)+' excluding construction.');
    }
  }
  for(const y of [...j.years].reverse())rows.push('Year '+y.day/365+' · '+y.people+' residents · '+y.food+' portions · '+brl(y.money));
  for(const e of j.entries)if(!filter||(filter==='orders'&&e.kind==='order')||(filter==='community'&&e.kind!=='order')||(filter==='food'&&['meeting','orchard'].includes(e.kind)))rows.push('Day '+day(e.time)+' · '+e.text+(e.kind==='gathering'&&e.people.length?' · '+e.people.map(id=>s.people.find(r=>r.id===id)?.name).join(', '):''));
  if(rows.length===1)rows.push('No further observations for this period yet.');
  return rows;
}

export function notebook(s,open,defs,previous,act){
  const section=document.createElement('section');
  section.className='notebook';
  const add=(parent,tag,label)=>{
    const el=document.createElement(tag);el.textContent=label;parent.append(el);return el;
  };
  function page(id,title,expanded=false){
    const item=add(section,'details','');
    item.dataset.page=id;
    item.open=previous?.querySelector('[data-page="'+id+'"]')?.open??expanded;
    add(item,'summary',title);
    return item;
  }
  function link(parent,label,screen,options){
    const b=add(parent,'button',label);b.dataset.record=parent.dataset.page+'-'+screen;b.type='button';b.onclick=()=>open(screen,options);
  }
  if(!s.unpack&&s.stage==='playing'){
    const story=s.mode!=='sandbox', supply=story?provisions(s):null, water=waterReserve(s);
    const first=story&&day(s.time)<=7&&!!s.gear&&!s.hideGuide;
    const guide=page('guide',first?'Around camp':story?'Camp guidance':'Living arrangements',first);
    const chapter=act&&goalChapter(s);
    if(chapter){
      const goals=page('goals','Goals · '+chapter.title+' · '+(chapter.goals.length-chapter.left)+' of '+chapter.goals.length,!first);
      if(s.goals?.hidden){
        const show=add(goals,'button','Show goals beside the village');
        show.type='button';show.onclick=()=>{act({unhide:true});show.remove();goals.querySelector('summary').focus();};
      }
      goals.append(goalList(s,chapter,act,true));
    }
    let hide;
    if(first){
      hide=add(guide,'button','Hide introductory guidance');
      hide.onclick=()=>{s.hideGuide=true;guide.open=false;hide.remove();guide.querySelector('summary').textContent='Camp guidance';guide.querySelector('summary').focus();};
    }
    if(story){
      const meals=supply.ready===1?'1 portion is ready.':supply.ready+' portions are ready.';
      add(guide,'p',water.empty?'No usable drinking water. Check water sources and access.':
        meals+' Your village usually needs '+s.people.length*3+' portions a day.');
      link(guide,water.empty?'Check water':'Review meals',water.empty?'water':'food');
      const more=page('needs','Food, water and work',!first&&(!supply.ready||water.empty));
      for(const line of supply.lines)add(more,'p',line);
      link(more,'Food purchases','food',{budget:true});
      link(more,'Check shifts','finances');
      add(more,'p',decimal(water.litres)+' L usable'+(water.hours==null?'':' · about '+decimal(water.hours)+' hours at current demand')+'. Drinking needs a clear path and at least half a litre in one enabled drinking tank.');
      link(more,'Water and sanitation','water');
    }
    if(hide)guide.append(hide);
    const living=story?page('living','Homes and shared life'):guide;
    const places=housingCoverage(s);
    const arrival=s.fieldNotes?.entries.find(e=>e.kind==='arrival'&&e.people.length&&day(s.time)-day(e.time)<7);
    if(arrival)add(living,'p',arrival.text+' Recheck beds and water for the larger household.');
    const sanitation=basicNeeds(s).find(x=>x.id==='sanitation');
    add(living,'p',places.covered+' of '+places.total+' residents could rest in a home or tent with current access. Review assignments in Residents → Work & home.');
    add(living,'p',sanitation.summary+' · '+sanitation.detail);
    link(living,'Check buildings','directory');
    add(living,'p',eventSites(s,'roda',defs).length?'There is a gathering place for the Sunday roda.':'A gathering place gives residents somewhere to meet on Sundays.');
    link(living,'Neighbours','neighbours');
    const received=s.finances?.categories;
    if(story)add(living,'p','Recorded wages '+brl(received?.outsideWork||0)+' · sales '+brl(received?.sales||0)+'. Bookings and listings are still conditional.');
  }
  const ahead=page('outlook','Seven-day outlook');
  for(const line of outlook(s))add(ahead,'p',line);
  link(ahead,'Finances','finances');link(ahead,'Projects','directory');link(ahead,'Crafting','crafting');
  const history=page('records','Village records',!!s.recordPriority);
  const label=add(history,'label','Keep in view ');
  const filter=add(label,'select','');
  for(const [key,title] of Object.entries({'':'All records',food:'Meals and imports',power:'Energy',habitat:'Habitat and harvests',income:'Operating cash',community:'Community life',orders:'Workshop deliveries'}))
    filter.add(new Option(title,key));
  filter.value=s.recordPriority||'';
  const rows=add(history,'div','');
  const draw=()=>{
    rows.replaceChildren();
    for(const line of register(s,filter.value))add(rows,'p',line);
  };
  filter.onchange=()=>{
    if(filter.value)s.recordPriority=filter.value;else delete s.recordPriority;
    draw();
  };
  draw();
  return section;
}
