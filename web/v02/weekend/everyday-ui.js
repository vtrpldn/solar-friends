// Panels of the honesty stall, swap corner, shared fridge and personal plots.
import {EVERYDAY} from './everyday-places.js';
import {STALL,PRICES,CRAFT,stallOf,stallReading} from './honesty-stall.js';
import {SWAP,WISHES,swapOf,isSwapDay,SWAP_OPENS,SWAP_CLOSES} from './swap-corner.js';
import {FRIDGE,labelsOn} from './shared-fridge.js';
import {CARE_ROOM,HERB_BED,HERBS_READY,KIT,SPRIGS_MOST,laidUp} from './health.js';
import {BEDS,plotText} from './own-plots.js';
import {poweredCooler} from './food-preservation.js';
import {foodPolicy} from './food-policy.js';
import {countPortions} from './food-storage.js';
import {MATERIALS,materialText} from './simulation.js';
import {calendar} from './weather.js';
import {brl} from './money.js';
import {farmNames,farmsOn} from './neighbours.js';

const add=(host,tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;host.append(el);return el;};
const row=(host,name,value)=>{const line=add(host,'div',undefined,'farm-row');add(line,'span',name);add(line,'strong',value);return line;};
function choice(host,label,options,current,select){
 const group=add(host,'div',undefined,'farm-choice');
 group.setAttribute('role','group');group.setAttribute('aria-label',label);
 for(const [key,name] of options){
  const b=add(group,'button',name);
  b.type='button';b.dataset.choice=key;b.setAttribute('aria-pressed',String(key===current));
  b.onclick=()=>select(key);
 }
}
const goodsText=o=>Object.entries(o||{}).map(([id,n])=>materialText(id,n)).join(', ');

function stall(host,s,p,changed){
 const st=stallOf(p),r=stallReading(s,p,MATERIALS);
 add(host,'p',r.place+(r.goods.length&&r.view>0?`. About ${Math.round(r.perDay)} would stop on a day like this.`:'.'));
 if(!foodPolicy(s).automatic)add(host,'p','Meal planning is off, so residents do not know what is spare. Turn it on in Almanac → Food to stock the stall.','low');
 add(host,'strong','On the shelf');
 if(!r.goods.length)add(host,'p',st.closed?'Closed. Nothing is being brought over.':'Empty. Residents bring what the village can spare.');
 for(const g of r.goods)row(host,`${materialText(g.id,g.n)}${g.old?' · not so fresh':''}`,`${brl(g.price)}${g.bag>1?` for ${g.bag}`:''}`);
 row(host,'Money box',brl(r.box));
 if(r.buyers)add(host,'p',`Last 7 days: ${r.buyers} ${r.buyers===1?'buyer':'buyers'} left ${brl(r.left)} for ${brl(r.owed)} of goods.`);
 add(host,'strong','Prices on the board');
 choice(host,'Prices',Object.entries(PRICES).map(([k,v])=>[k,v.name]),st.price||'fair',k=>{st.price=k;changed(`Stall prices: ${PRICES[k].name.toLowerCase()}.`);});
 choice(host,'Baskets',[['no','Food only'],['yes','Food and baskets']],st.crafts?'yes':'no',k=>{st.crafts=k==='yes';changed(st.crafts?`Spare ${MATERIALS[CRAFT].name} will go on the stall too.`:'The stall sells food only.');});
 choice(host,'Stall',[['open','Open'],['closed','Closed']],st.closed?'closed':'open',k=>{st.closed=k==='closed';changed(st.closed?'Residents stop stocking the stall.':'Residents will stock the stall again.');});
}
function swap(host,s,p,changed){
 const w=swapOf(p),{hour}=calendar(s.time),open=isSwapDay(s)&&hour>=SWAP_OPENS&&hour<SWAP_CLOSES;
 add(host,'p',open?`Open now, until 11:30.${w.here?.length?` ${w.here.length} here.`:''}`:'Opens on Saturday, 9:00 to 11:30.');
 if(w.goods.length)row(host,'On the table',goodsText(Object.fromEntries(w.goods.map(g=>[g.id,g.n]))));
 if(w.last){
  const given=goodsText(w.last.given),got=goodsText(w.last.got);
  add(host,'p',`${w.last.day===calendar(s.time).absoluteDay?'Today':'Last time'}: ${w.last.came?farmNames(Object.fromEntries(w.last.who.map(id=>[id,1])))+' came':'nobody came'}. ${got?`We gave ${given} and got ${got}.`:'Nothing changed hands.'}`);
 }
 const day=calendar(s.time).absoluteDay,next=day+(5-day%7+7)%7,busy=farmsOn(next).filter(f=>f.busy);
 if(busy.length)add(host,'p',`${busy.map(f=>f.name).join(' and ')} cannot come ${next===day?'today':'this Saturday'}: there is too much work on their own land.`);
 add(host,'strong','What we are looking for');
 choice(host,'What we are looking for',Object.entries(WISHES),w.wish,k=>{w.wish=k;changed(`Word goes round: ${WISHES[k].toLowerCase()} wanted.`);});
}
function fridge(host,s,p){
 const cold=poweredCooler(s.infrastructure.nodes[p.id]),n=countPortions(p.stores||{}),labels=labelsOn(s,p);
 add(host,'p',cold?'Cold. Food keeps longer in here.':'No power. Food keeps no longer than on a shelf.',cold?undefined:'low');
 row(host,'Portions ready to eat',String(n));
 for(const l of labels)row(host,'Labelled',s.people.find(r=>r.id===l.by)?.name||'');
 if(n&&!labels.length)add(host,'p','No names on anything. Help yourself.');
}
function plots(host,s,p){
 const list=p.plots||[];
 for(const b of list){
  row(host,`${s.people.find(r=>r.id===b.owner)?.name||''}${b.picked?` · ${b.picked} kg so far`:''}`,plotText(s,b));
 }
 const free=BEDS-list.length;
 if(free)add(host,'p',`${free} ${free===1?'plot is':'plots are'} free. Residents who like growing things take one in their free time.`);
}
function careRoom(host,s,p){
 const inside=s.people.filter(r=>r.restSite===p.id);
 row(host,'Beds in use',`${inside.length} of 2`);
 for(const r of inside)row(host,'Resting',r.name);
 const shelf=p.stores?.[KIT]||0,all=s.materials[KIT]||0;
 row(host,'Dressings',`${shelf} here${all>shelf?`, ${all-shelf} elsewhere`:''}`);
 if(!inside.length)add(host,'p',s.people.some(laidUp)?'Whoever is resting went to bed elsewhere.':'Nobody needs it now.');
}
function herbs(host,s,p){
 const b=p.herbs||{age:0,sprigs:0,moisture:.6};
 if(b.age<HERBS_READY)add(host,'p',`Settling in, ${Math.round(b.age/HERBS_READY*100)}% of the way to a first picking.`);
 else row(host,'Guaco for tea',b.sprigs<1?'None ready':`${Math.floor(b.sprigs)} of ${SPRIGS_MOST} days’ worth`);
 if(b.moisture<.2)add(host,'p','Dry. It grows slowly until it rains.','low');
}
export function renderEveryday(panel,s,p,def,changed){
 panel.hidden=!EVERYDAY.includes(p.key)||p.work<def.work||!!p.removal;
 if(panel.hidden)return;
 const draft=document.createElement('div');
 if(s.mode==='sandbox'&&p.key!==FRIDGE)add(draft,'p','Works in Story mode, where goods and time are counted.');
 else (p.key===STALL?stall:p.key===SWAP?swap:p.key===FRIDGE?fridge:p.key===CARE_ROOM?careRoom:p.key===HERB_BED?herbs:plots)(draft,s,p,changed);
 // Rebuild only when something reads differently, so a button keeps its focus.
 const key=`${p.id}:${draft.innerHTML}`;
 if(panel.dataset.reading===key)return;
 const focus=panel.contains(document.activeElement)&&document.activeElement.dataset.choice;
 panel.dataset.reading=key;
 panel.replaceChildren(...draft.childNodes);
 if(focus)panel.querySelector(`[data-choice="${focus}"]`)?.focus();
}
