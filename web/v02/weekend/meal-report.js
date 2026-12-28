import {HOUR} from './weather.js';
import {amount,counted} from './amounts.js';
import {quantityText} from './material-measures.js';
import {brl} from './money.js';

const names={grown:'Village crops',animal:'Animal products',gathered:'Caught or gathered',bought:'Bought',starting:'Initial stores',unknown:'Unknown source'};
const settings=new WeakMap();
const periods=[[1,'Yesterday'],[7,'7 days'],[28,'28 days']];
const add=(row,k,n)=>row[k]=(row[k]||0)+n;
const sumInto=(target,src)=>{for(const [k,n] of Object.entries(src||{}))add(target,k,n);};
const portions=row=>Object.entries(row).map(([k,n])=>amount(n)+' '+k).join(' · ');
const quantities=(row,materials)=>Object.entries(row).map(([id,n])=>quantityText(id,n)+' '+materials[id].name.toLowerCase()).join(' · ');

// A missing close breaks the comparison. Never join two disconnected weeks.
export function mealReport(s,n){
 const days=s.fieldNotes?.days||[], rows=[];
 let expected=(s.fieldNotes?.day??(days.at(-1)?.day+1))-1;
 for(let i=days.length-1;i>=0&&rows.length<n;i--){
  const day=days[i];
  if(!day.complete||day.day!==expected--)break;
  rows.push(day);
 }
 const diet={},groups={},sold={},spoiled={},by=new Map(),ill=new Set();
 let guests=0,donated=0,cents=0,missed=0,away=0,hours=0;
 for(const r of rows){
  sumInto(diet,r.diet);
  for(const name of r.illness||[])ill.add(name);
  hours+=(r.hungryTime||0)/HOUR;
  cents+=r.foodBought||0;
  if(!r.dining)continue;
  const d=r.dining;
  sumInto(groups,d.groups);sumInto(sold,d.sold);sumInto(spoiled,d.spoiled);
  guests+=d.guests;donated+=d.donated;missed+=d.missed;
  for(const [id,v] of Object.entries(d.by)){
   if(!by.has(id))by.set(id,{name:v.name});
   const person=by.get(id);
   for(const k of ['served','away','missed','hungryTime','fetching'])add(person,k,v[k]||0);
   away+=v.away;
  }
 }
 const total=Object.values(diet).reduce((a,b)=>a+b,0);
 const verified=rows.length===n&&rows.every(r=>r.diet)&&!diet.unknown&&total>0;
 const share=verified?(diet.grown||0)/total:null;
 const tracked=rows.filter(r=>r.dining).length;
 return {diet,groups,sold,spoiled,by,ill,guests,donated,cents,missed,away,hours,total,share,tracked,rows};
}
function addElement(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
export function renderMeals(panel,s,materials){
 const prefs=settings.get(s)||{days:7,open:false};
 settings.set(s,prefs);
 const root=addElement(panel,'details',null,'meal-report');
 root.open=prefs.open;
 root.ontoggle=()=>{if(root.isConnected)prefs.open=root.open;};
 const summary=addElement(root,'summary');
 const choices=addElement(root,'div',null,'meal-period');
 const report=addElement(root,'div',null,'meal-detail');
 for(const [days,text] of periods){
  const button=addElement(choices,'button',text);
  button.type='button';button.dataset.days=days;
  button.onclick=()=>{prefs.days=days;draw();};
 }
 function draw(){
  const days=prefs.days;
  for(const button of choices.children)button.setAttribute('aria-pressed',String(+button.dataset.days===days));
  const {rows,diet,share,total,groups,by,missed,guests,donated,cents,sold,spoiled,away,hours,ill,tracked}=mealReport(s,days);
  summary.textContent=share==null?'Meal origins unavailable':Math.round(share*100)+'% of resident servings from village crops · '+counted(days,'day');
  report.replaceChildren();
  const p=text=>addElement(report,'p',text);
  if(!rows.length){p('The first full day is still to come. Meals, food losses and hunger are recorded at midnight.');return;}
  if(rows.length<days)p(counted(rows.length,'complete day')+' available. A full period is needed for a percentage.');
  if(!total)p(rows.every(d=>d.diet)?'No resident ate from the pantry during these days.':'These records lack meal origins.');
  else{
   const bar=addElement(report,'div',null,'meal-bar');
   bar.setAttribute('aria-hidden','true');
   const legend=addElement(report,'div',null,'meal-legend');
   for(const [k,name] of Object.entries(names))if(diet[k]){
    const part=addElement(bar,'span');part.dataset.source=k;part.style.width=diet[k]*100/total+'%';
    const key=addElement(legend,'span',name+' · '+amount(diet[k]));key.dataset.source=k;
   }
   p(counted(total,'serving')+' eaten at home, including shared meals. Mixed dishes are split by ingredient mass.');
   if(diet.unknown)p('Some food has no recorded source. Its share stays unknown.');
  }
  if(!tracked){p('Detailed records begin on the first new day of play.');return;}
  if(tracked<rows.length)p('Individual and group records cover '+counted(tracked,'day')+'.');
  const entries=addElement(report,'dl');
  const line=(name,value)=>{addElement(entries,'dt',name);addElement(entries,'dd',value);};
  if(Object.keys(groups).length)line('Food groups',portions(groups));
  line('Other meals',away+' away · '+guests+' for guests · '+donated+' donated');
  line('Food purchases',rows.every(r=>r.foodBought!=null)?brl(cents/100):'Incomplete purchase records');
  if(Object.keys(sold).length)line('Sold in town',quantities(sold,materials));
  if(Object.keys(spoiled).length)line('Spoiled',quantities(spoiled,materials));
  const block=rows.find(r=>r.dining?.kitchen);
  if(block)line('Empty pantry','Day '+(block.day+1)+' · '+block.dining.kitchen);
  if(ill.size)line('Ill at day end',[...ill].join(', '));
  if(!by.size)return;
  const table=addElement(report,'table',null,'food-stock-table');
  const caption=addElement(table,'caption',counted(missed,'missed meal')+' · '+amount(hours,2)+' h with someone acutely hungry');
  if(missed||hours)caption.className='meal-warning';
  const header=addElement(addElement(table,'thead'),'tr');
  for(const label of ['Resident','Served','Away','Missed','Hungry','Fetching or eating'])addElement(header,'th',label).scope='col';
  const body=addElement(table,'tbody');
  for(const v of by.values()){
   const tr=addElement(body,'tr');addElement(tr,'th',v.name).scope='row';
   for(const value of [v.served,v.away,v.missed,amount(v.hungryTime/HOUR,2)+' h',amount(v.fetching/HOUR,2)+' h'])addElement(tr,'td',value);
  }
  p('A missed meal means fullness below 30 at the end of breakfast, lunch or supper without a recent meal or a pickup underway. Acute hunger starts below 15. Fetching or eating time is part of that total.');
 }
 draw();
}
