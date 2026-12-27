// The goals card beside the village, and the same goals as a page in Almanac → Overview.
import {blueprintQuote,PROJECTS,MATERIALS} from './simulation.js';
import {currentChapter,look} from './village-goals.js';
import {goalPrices} from './goal-prices.js';
import {constructionReason} from './build-wait.js';
import {projectLabel} from './project-names.js';

const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
export const goalView=s=>look(s,PROJECTS,goalPrices(s,PROJECTS,MATERIALS,blueprintQuote));
export const goalChapter=s=>currentChapter(s,goalView(s));

// `act` runs a goal's button: it starts a placement or opens the page where the goal is met.
function goalRow(s,goal,act,open){
  const row=el('li',undefined,goal.reached?'reached':'');
  row.dataset.goal=goal.id;
  const title=el(open?'strong':goal.reached?'span':'button',goal.title);
  if(title.type){title.type='button';title.dataset.goalAct='open-'+goal.id;title.onclick=()=>act({show:goal.id});}
  row.append(el('i',goal.reached?'✓':'○'),title);
  row.firstChild.setAttribute('aria-hidden','true');
  if(goal.reached){row.append(el('small','Done','visually-hidden'));return row;}
  if(!open)return row;
  row.append(el('p',goal.why));
  if(goal.at){
    const bar=el('progress');
    bar.max=goal.at.of||1;bar.value=goal.at.have;bar.setAttribute('aria-label',goal.title);
    row.append(bar,el('small',goal.at.text));
  }
  const site=goal.act.build&&s.projects.find(p=>p.key===goal.act.build&&!p.removal&&p.work<PROJECTS[p.key].work);
  if(site){
    row.append(el('small',projectLabel(site,PROJECTS,s)+' · '+constructionReason(s,site)));
    if(site.prioritized)row.append(el('small','✓ First in the build queue'));
    else{
      const first=el('button','Do this next');
      first.type='button';first.dataset.goalAct='first';first.onclick=()=>act({prioritize:site.id});
      row.append(first);
    }
  }else{
    const button=el('button',goal.act.label);
    button.type='button';button.dataset.goalAct=goal.id;button.onclick=()=>act(goal.act);
    row.append(button);
  }
  return row;
}
export function goalList(s,chapter,act,expanded){
  const list=el('ul',undefined,'goal-list');
  const shown=chapter.goals.find(g=>g.id===chosen&&!g.reached)||chapter.goals.find(g=>!g.reached);
  for(const goal of chapter.goals)list.append(goalRow(s,goal,act,expanded||goal===shown));
  return list;
}

let signature='',chosen=null; // The goal the player opened on the card; otherwise the first one left.
export function renderGoals(panel,s,visible,act){
  const chapter=visible&&!s.goals?.hidden?goalChapter(s):null;
  panel.hidden=!chapter;
  if(!chapter){signature='';return;}
  const perform=action=>{
    if(!action.show)return act(action);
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
  panel.replaceChildren(hide,el('h2',chapter.title),
    el('small','Goals '+(chapter.index+1)+' of '+chapter.of+' · '+(chapter.goals.length-chapter.left)+' of '+chapter.goals.length+' done'),list);
  if(focus)(panel.querySelector('[data-goal-act="'+focus+'"]')||panel.querySelector('.goal-list button')||hide).focus();
}
