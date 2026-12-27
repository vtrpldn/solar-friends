// The build queue in the Projects panel: what comes first, why, who is on it and what it waits for.
// The rules are in build-order.js; this only draws them and passes on the player's changes.
import {PROJECTS,buildQueue,requiredLoads} from './simulation.js';
import {BANDS} from './build-order.js';
import {constructionReason,hoursLeft} from './build-wait.js';
import {constructionProgress} from './construction-logistics.js';
import {constructionMeters} from './desktop-ui.js';
import {projectLabel} from './project-names.js';
import {pathRoutes,pathId} from './path-work.js';

const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const ordinal=n=>n+(n%10===1&&n%100!==11?'st':n%10===2&&n%100!==12?'nd':n%10===3&&n%100!==13?'rd':'th');
export const queueName=(s,p)=>p.key==='road'?'Village path':projectLabel(p,PROJECTS,s);
export function crewText(s,p){
  const crew=s.people.filter(r=>r.job===p.id).map(r=>r.name);
  return crew.length?'On it: '+crew.join(', ')+'. ':'';
}
// One line for the building's own panel.
export function queuePlace(s,p){
  const rows=buildQueue(s),i=rows.findIndex(row=>row.p===p);
  if(i<0)return '';
  return (rows.length===1?'The only building in the queue.':ordinal(i+1)+' of '+rows.length+' in the build queue.')+' '+rows[i].reason;
}

let signature='';
export function renderBuildQueue(host,s,{illustrate,select,act}){
  const rows=buildQueue(s),paths=pathRoutes(s.projects,PROJECTS.road.work);
  const list=document.createDocumentFragment();
  if(rows.length>1)list.append(el('p',s.buildQueue?'Your order comes first. Residents arrange the rest by what the village needs.':'Residents arrange this by what the village needs. Move anything and your order wins.','queue-note'));
  if(s.buildQueue){
    const reset=el('button','Let residents decide the order','queue-reset');
    reset.type='button';reset.dataset.queueAct='reset';reset.onclick=()=>act('release');
    list.append(reset);
  }
  let group;
  for(const [i,row] of rows.entries()){
    const p=row.p,def=PROJECTS[p.key],name=queueName(s,p);
    const heading=row.place>=0||row.withYours?'Your order':BANDS[row.band];
    if(rows.length>1&&heading!==group){
      group=heading;
      const title=el('h3',heading);
      if(heading!=='Your order'&&rows.filter(o=>o.place<0&&!o.withYours&&o.band===row.band).length>1)title.append(el('small','Residents pick by taste and skill here'));
      list.append(title);
    }
    const item=el('div',undefined,'task queued');
    item.dataset.queued=p.id;
    item.tabIndex=-1; // Takes the focus when the button just pressed is no longer needed.
    const path=p.key==='road'&&paths.get(pathId(p));
    const progress=constructionProgress(s,p,def,requiredLoads(p));
    const open=el('button');
    open.type='button';open.dataset.project=p.id;open.onclick=()=>select(p);
    const art=el('img');art.alt='';illustrate(art,def.asset);
    open.append(el('b',String(i+1),'queue-place'),art,el('span',name),el('em',path?path.laid*2+' / '+path.count*2+' m':progress.phase));
    item.append(open,el('p',row.reason,'queue-reason'));
    if(path){
      const bar=el('progress');bar.max=path.count;bar.value=path.laid+p.work/def.work;bar.setAttribute('aria-label','Path laid');
      item.append(bar);
    }else item.append(constructionMeters(p,def,requiredLoads(p)));
    const left=hoursLeft(s,p);
    item.append(el('small',crewText(s,p)+constructionReason(s,p).replace(/^\d+% built\. /,'')+(left>=1?' About '+Math.round(left)+' working hours to go with this crew.':''),'task-work-status'));
    const moves=el('div',undefined,'queue-moves');
    const move=(id,label,title,run)=>{
      const b=el('button',label);
      b.type='button';b.dataset.queueAct=id+p.id;b.setAttribute('aria-label',title);b.title=title;b.onclick=run;
      moves.append(b);
    };
    if(rows.length>1){
      if(i>0)move('up','↑','Move '+name+' up',()=>act('move',p,-1));
      if(i<rows.length-1)move('down','↓','Move '+name+' down',()=>act('move',p,1));
    }
    if(row.place===0){
      const on=el('span','✓ Doing this next','queue-first');moves.append(on);
    }else move('first','Do this next','Put '+name+' first',()=>act('first',p));
    if(row.place>=0)move('free','Undo','Let residents decide where '+name+' comes',()=>act('release',p));
    item.append(moves);
    list.append(item);
  }
  if(!rows.length)list.append(el('p','Nothing is waiting to be built. Choose Build to plan something.','queue-note'));
  // Redraw only when something it says has changed, so a button is never replaced mid-click.
  const holder=el('div');holder.append(list);
  const next=[...holder.querySelectorAll('progress')].map(b=>b.value.toFixed(3)).join()+[...holder.querySelectorAll('[data-queue-act]')].map(b=>b.dataset.queueAct).join()+holder.textContent;
  if(next===signature&&host.childElementCount)return;
  signature=next;
  const focused=host.contains(document.activeElement)?document.activeElement.dataset:null;
  host.replaceChildren(...holder.childNodes);
  if(focused?.queueAct){
    const again=host.querySelector('[data-queue-act="'+focused.queueAct+'"]');
    (again||host.querySelector('[data-queued="'+focused.queueAct.replace(/\D/g,'')+'"]')||host.querySelector('button'))?.focus({preventScroll:true});
  }else if(focused?.project)host.querySelector('[data-project="'+focused.project+'"]')?.focus({preventScroll:true});
}
