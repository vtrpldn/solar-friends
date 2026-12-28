// The goals card beside the village, and the same goals in Almanac → Overview.
import {blueprintQuote,PROJECTS,MATERIALS,requiredLoads} from './simulation.js';
import {outOf} from './amounts.js';
import {currentChapter,look} from './village-goals.js';
import {goalPrices} from './goal-prices.js';
import {constructionReason} from './build-wait.js';
import {projectLabel} from './project-names.js';

const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
export const goalView=s=>look(s,PROJECTS,goalPrices(s,PROJECTS,MATERIALS,blueprintQuote));
// The agreement lives in Neighbours. Goals stay about the village itself.
export const goalChapter=s=>currentChapter(s,goalView(s));

// `act` runs a goal's button: it starts a placement or opens the page where the goal is met.
const siteOf=(s,goal)=>goal.act.build&&s.projects.find(p=>p.key===goal.act.build&&!p.removal&&p.work<PROJECTS[p.key].work);
// How far a planned building is, short enough for a closed row.
export function siteProgress(site){
  const loads=requiredLoads(site);
  return site.pendingMaterials?'Materials on the way':site.delivered<loads?outOf(site.delivered,loads,'loads')+' carried over':Math.floor(site.work/PROJECTS[site.key].work*100)+'% built';
}
function goalRow(s,goal,act,open){
  const row=el('li',undefined,goal.reached?'reached':'');
  row.dataset.goal=goal.id;
  const title=el(open?'strong':goal.reached?'span':'button',goal.title);
  if(title.type){title.type='button';title.dataset.goalAct='open-'+goal.id;title.onclick=()=>act({show:goal.id});}
  row.append(el('i',goal.reached?'✓':'○'),title);
  row.firstChild.setAttribute('aria-hidden','true');
  if(goal.reached){row.append(el('small','Done','visually-hidden'));return row;}
  const site=siteOf(s,goal);
  if(!open){
    if(site)row.append(el('small',siteProgress(site)));
    return row;
  }
  row.append(el('p',goal.why));
  if(s.goals?.archived?.[goal.id]!=null)row.append(el('small','Historical award · unverified under the current rules'));
  if(goal.id==='local'&&!goal.at)row.append(el('small','Waiting for seven full days of recorded meal origins.'));
  if(goal.at){
    const bar=el('progress');
    bar.max=goal.at.of||1;bar.value=goal.at.have;bar.setAttribute('aria-label',goal.title);
    row.append(bar,el('small',goal.at.text));
  }
  if(site){
    row.append(el('small',projectLabel(site,PROJECTS,s)+' · '+constructionReason(s,site)));
    // The same switch as in the build queue and the building's own panel.
    const first=el('button',site.prioritized?'✓ Doing this next · Undo':'Do this next');
    first.type='button';first.dataset.goalAct='first';
    first.setAttribute('aria-pressed',String(!!site.prioritized));
    first.onclick=()=>act(site.prioritized?{release:site.id}:{prioritize:site.id});
    row.append(first);
  }else{
    const button=el('button',goal.act.label);
    button.type='button';button.dataset.goalAct=goal.id;button.onclick=()=>act(goal.act);
    row.append(button);
  }
  return row;
}
// Point at the next thing to decide. A goal residents are already building needs nothing more.
function goalToShow(s,chapter){
  const left=chapter.goals.filter(g=>!g.reached);
  return left.find(g=>g.id===chosen)||left.find(g=>!siteOf(s,g))||left[0];
}
export function nextGoal(s,chapter,act){
  const list=el('ul',undefined,'goal-list');
  list.append(goalRow(s,goalToShow(s,chapter),act,true));
  return list;
}
export function goalList(s,chapter,act,expanded){
  const list=el('ul',undefined,'goal-list');
  const shown=goalToShow(s,chapter);
  for(const goal of chapter.goals)list.append(goalRow(s,goal,act,expanded||goal===shown));
  return list;
}

let signature='',chosen=null; // The goal the player opened on the card; otherwise the first one left.
export function renderGoals(panel,s,visible,act){
  const chapter=visible&&!s.goals?.hidden?goalChapter(s):null;
  panel.hidden=!chapter;
  if(!chapter){signature='';return;}
  const perform=action=>{
    if(!action.show){
      if(action.build)chosen=null; // Once it is placed, move on to the next goal.
      return act(action);
    }
    chosen=action.show;
    renderGoals(panel,s,true,act);
    panel.querySelector('[data-goal="'+chosen+'"] [data-goal-act]')?.focus();
  };
  const list=goalList(s,chapter,perform,false);
  // Redraw only when something it says has changed, so a button is never replaced mid-click.
  const next=chapter.id+list.textContent+(list.querySelector('progress')?.value??'');
  if(next===signature&&panel.childElementCount)return;
  const focus=panel.contains(document.activeElement)?document.activeElement.dataset.goalAct:null;
  signature=next;
  const hide=el('button','×','goals-hide');
  hide.type='button';hide.setAttribute('aria-label','Hide goals');hide.dataset.goalAct='hide';
  hide.onclick=()=>perform({hide:true});
  const title=el('h2',chapter.title);
  title.dataset.hint='goals';
  panel.replaceChildren(hide,title,
    el('small',s.commons?'Chosen by the village':'Goals '+(chapter.index+1)+' of '+chapter.of+' · '+(chapter.goals.length-chapter.left)+' of '+chapter.goals.length+' done'),list);
  if(focus)(panel.querySelector('[data-goal-act="'+focus+'"]')||panel.querySelector('.goal-list button')||hide).focus();
}
