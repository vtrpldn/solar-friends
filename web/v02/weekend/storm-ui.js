import {calendar,forecast} from './weather.js';
import {disabledReason} from './disabled-info.js';
import {decisionDue,mulchNeed,stormNow,stormOn,stormOptions,strength} from './storms.js';

const plural=(n,one,many=one+'s')=>`${n} ${n===1?one:many}`;
const PLANS={secure:'buildings tied down',crops:'crop beds covered',none:'no preparation'};
const clock=time=>`${String(calendar(time).hour|0).padStart(2,'0')}:00`;
const when=(s,time)=>calendar(time).absoluteDay===calendar(s.time).absoluteDay?`today around ${clock(time)}`:`tomorrow around ${clock(time)}`;

// The three-day outlook, with storms marked on the day they arrive.
export function outlookText(s){
  const today=calendar(s.time).absoluteDay;
  return forecast(s).map((d,i)=>{
    const storm=stormOn(s,today+i);
    return `Day ${d.day}: ${d.rain}${storm?` and ${strength(storm.severity).toLowerCase()}`:''}, ${d.temperature}`;
  }).join(' · ');
}
export function stormStatus(s){
  const a=s.storms?.active;
  if(!a)return '';
  return stormNow(s)?`${strength(a.severity)} over the village until ${clock(a.end)} · ${PLANS[a.choice||'none']}`
    :`${strength(a.severity)} due ${when(s,a.start)} · ${a.choice?PLANS[a.choice]:'waiting for your decision'}`;
}

// One card for weather that needs a decision, plus the standing order in the forecast.
// count(id) reads the stores; act(kind, choice) returns an error or ''; order(choice) sets the
// standing order.
export function createStormUI({defs,count,act,order}){
  const card=document.createElement('section');
  card.id='storm-card';card.className='paper';card.hidden=true;
  card.setAttribute('role','region');card.setAttribute('aria-labelledby','storm-title');
  document.getElementById('rain').after(card);
  const extra=document.createElement('div');
  extra.className='storm-outlook';extra.hidden=true;
  extra.innerHTML='<p></p><label>Before every storm <select><option value="">Ask me</option><option value="secure">Tie buildings down</option><option value="crops">Cover crop beds</option></select></label>';
  document.getElementById('weather-forecast').after(extra);
  const select=extra.querySelector('select');
  select.onchange=()=>order(select.value||null);
  let signature='';

  function option(kind,choice,title,detail,blocked){
    const button=document.createElement('button');
    button.dataset.choice=choice;
    button.innerHTML='<b></b><span></span>';
    button.firstChild.textContent=title;button.lastChild.textContent=blocked||detail;
    button.disabled=!!blocked;disabledReason(button,blocked);
    button.onclick=()=>{
      const repeat=card.querySelector('input')?.checked&&choice!=='none';
      const error=act(kind,choice);
      if(!error&&repeat)order(choice);
    };
    return button;
  }
  function draw(s,due){
    if(due==='storm'){
      const a=s.storms.active,options=stormOptions(s,defs);
      const short=n=>count('wood')<n?`Needs ${n} timber · ${count('wood')} in store`:'';
      card.innerHTML=`<small>Weather warning</small><h2 id="storm-title"></h2><p>Wind wears buildings and batters open crops. Trees within 16 m shelter a site, up to half. Bare riverbanks also flood.</p><div class="storm-options"></div><label class="storm-repeat"><input type="checkbox"> Do the same before every storm</label>`;
      card.querySelector('h2').textContent=`${strength(a.severity)} ${a.severity<.55?'arrive':'arrives'} ${when(s,a.start)}`;
      const {secure,crops}=options;
      card.querySelector('.storm-options').append(
        option('storm','secure','Tie buildings down',`${plural(secure.sites,'building')} · ${secure.wood} timber · 70% less wear`,secure.sites?short(secure.wood):'No finished buildings to protect'),
        option('storm','crops','Cover crop beds',`${plural(crops.sites,'bed')} · ${crops.wood} timber · 75% less crop loss`,crops.sites?short(crops.wood):'No open crops to protect'),
        option('storm','none','Ride it out','Save the timber and repair afterwards'));
      return;
    }
    const kg=mulchNeed(s,defs);
    card.innerHTML='<small>Dry spell</small><h2 id="storm-title">No rain in sight for six days</h2><p>Open beds will dry out unless they are watered. Mulch covers the soil and slows the drying, then feeds the soil as it breaks down.</p><div class="storm-options"></div>';
    card.querySelector('.storm-options').append(
      option('dry','mulch','Mulch open beds',`${kg} kg of compostable residues`,!kg?'The beds are already well covered':count('scraps')<kg?`Needs ${kg} kg of residues · ${count('scraps')} kg in store`:''),
      option('dry','none','Rely on watering','Check that tanks and pumps can keep up'));
  }
  return {
    render(s,visible){
      const due=visible&&decisionDue(s);
      // With nothing built or planted yet there is no choice to make.
      const show=due==='dry'||due==='storm'&&Object.values(stormOptions(s,defs)).some(o=>o.sites);
      card.hidden=!show;
      extra.hidden=s.mode==='sandbox'||!(s.storms?.last>=0);
      if(!extra.hidden){
        const status=extra.firstChild;
        status.textContent=stormStatus(s);status.hidden=!status.textContent;
        select.value=s.storms.standing||'';
      }
      if(!show){signature='';return;}
      const next=JSON.stringify([due,due==='storm'?[s.storms.active,stormOptions(s,defs),when(s,s.storms.active.start)]:mulchNeed(s,defs),count('wood'),count('scraps')]);
      if(next===signature)return;
      signature=next;
      const repeat=card.querySelector('input')?.checked,focused=card.contains(document.activeElement)&&document.activeElement.dataset.choice;
      draw(s,due);
      if(repeat&&card.querySelector('input'))card.querySelector('input').checked=true;
      if(focused)card.querySelector(`[data-choice=${focused}]`)?.focus({preventScroll:true});
    },
  };
}
