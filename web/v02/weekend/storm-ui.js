import {calendar,forecast} from './weather.js';
import {prepared,stormNow,stormOn,stormOptions,strength} from './storms.js';

const plural=(n,one,many=one+'s')=>`${n} ${n===1?one:many}`;
const PLANS={secure:'buildings tied down',crops:'crop beds covered'};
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
export function stormStatus(s,defs,count){
  const a=s.storms?.active;
  if(!a)return '';
  const now=stormNow(s),standing=s.storms.standing;
  let plan='no preparation';
  if(prepared(a))plan=PLANS[a.choice];
  else if(standing&&!now){
    const {sites,wood}=stormOptions(s,defs)[standing];
    plan=!sites?'nothing to protect yet':count('wood')<wood?`waiting for ${wood} timber, ${count('wood')} in store`:'preparing within the hour';
  }
  return `${strength(a.severity)} ${now?`over the village until ${clock(a.end)}`:`due ${when(s,a.start)}`} · ${plan}`;
}
// What the chosen standing order costs and saves, for the village as it is now.
function orderText(s,defs){
  const {secure,crops}=stormOptions(s,defs);
  return {
    secure:`Tying down ${plural(secure.sites,'building')} takes ${secure.wood} timber and cuts storm wear by 70%.`,
    crops:`Covering ${plural(crops.sites,'bed')} takes ${crops.wood} timber and cuts crop loss by 75%.`,
  }[s.storms.standing]||'Wind wears buildings and batters open crops. Preparing uses timber.';
}

// The village's standing order for storms, under the forecast. count(id) reads the stores;
// order(choice) sets the order.
export function createStormUI({defs,count,order}){
  const extra=document.createElement('div');
  extra.className='storm-outlook';extra.hidden=true;
  extra.innerHTML='<p></p><label>Before every storm <select><option value="">Do nothing</option><option value="secure">Tie buildings down</option><option value="crops">Cover crop beds</option></select></label><p class="storm-order"></p>';
  document.getElementById('weather-forecast').after(extra);
  const status=extra.querySelector('p'),select=extra.querySelector('select'),note=extra.querySelector('.storm-order');
  select.onchange=()=>order(select.value||null);
  return {
    render(s){
      extra.hidden=s.mode==='sandbox'||!(s.storms?.last>=0);
      if(extra.hidden)return;
      status.textContent=stormStatus(s,defs,count);status.hidden=!status.textContent;
      select.value=s.storms.standing||'';
      note.textContent=orderText(s,defs);
    },
  };
}
