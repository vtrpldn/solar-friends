import {PROJECTS,PROCESSES,materialText,removalPreview,removeProject,quoteText} from './simulation.js';
import {removalError,removalLabor,removalYield} from './building-lifecycle.js';
import {projectLabel} from './project-names.js';
import {brl} from './money.js';

const element = (tag, text, className) => {
  const node=document.createElement(tag);
  if (text) node.textContent=text;
  if (className) node.className=className;
  return node;
};
function items(parts) {
  return Object.entries(parts).filter(([,n])=>n>0).map(([id,n])=>materialText(id,n)).join(' · ') || 'None';
}

function decision(title,keep,afterClose) {
  const dialog=element('dialog',null,'building-decision');
  const heading=element('h2',title);
  heading.id='decision-heading';
  dialog.setAttribute('aria-labelledby',heading.id);
  const content=element('div');
  const footer=element('div',null,'dialog-actions');
  const cancel=element('button',keep);
  cancel.autofocus=true;
  cancel.onclick=()=>dialog.close();
  footer.append(cancel);
  dialog.append(heading,element('small','Ⅱ Village paused','paused-note'),content,footer);
  dialog.onclose=()=>{dialog.remove();afterClose();};
  document.body.append(dialog);
  return {dialog,content,footer,cancel,show:()=>{dialog.showModal();cancel.focus();}};
}

export function reviewRemoval(s, p, changed, afterClose) {
  const name=projectLabel(p,PROJECTS,s);
  const {dialog,content,footer,show}=decision('Remove '+name+'?', 'Keep building',afterClose);
  const error=removalError(s,p.id,'salvage',PROJECTS);
  const node=s.infrastructure?.nodes[p.id];
  const residents=s.people.filter(r=>r.home===p.id || r.restSite===p.id || r.job===p.id);
  const water=node?.water?.reduce((a,b)=>a+b,0)||0;
  const links=s.infrastructure?.links?.filter(l=>l.from===p.id || l.to===p.id).length||0;
  content.append(element('p','Residents affected · '+(residents.map(r=>r.name).join(', ')||'None')),
    element('p',`Lost with either option · ${Number(water.toFixed(2))} L of liquids · ${Number((node?.charge||0).toFixed(3))} kWh · ${links} utility connections`));
  const choices=element('div',null,'removal-choices');
  content.append(choices);
  const confirm=element('button',null,'destructive');
  function choose(mode){
    confirm.disabled=!!removalPreview(s,p,mode);
    confirm.textContent=(mode==='salvage'?'Salvage ':'Demolish ')+name;
    confirm.onclick=()=>{
      const issue=removeProject(s,p.id,mode);
      changed(issue||`${name} · Dismantling queued. Undo before work begins.`);
      dialog.close();
    };
    for(const button of choices.children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  }
  for(const mode of ['salvage','demolish']){
    const {recovered,lost}=removalYield(p,PROJECTS,PROCESSES,mode);
    const minutes=Math.ceil(removalLabor(PROJECTS[p.key],mode,p)*.45);
    const hours=Math.floor(minutes/60);
    const duration=[hours && hours+' h',minutes%60 && minutes%60+' min'].filter(Boolean).join(' ');
    const option=element('button');
    option.dataset.mode=mode;
    option.append(element('strong',mode==='salvage'?'Salvage':'Demolish'),
      element('span',`≈ ${duration} of work`),
      element('b','Recovered'),element('span',items(recovered)),
      element('b','Lost'),element('span',items(lost)));
    const issue=removalPreview(s,p,mode);
    if(issue)option.append(element('span',issue));
    option.onclick=()=>choose(mode);
    choices.append(option);
  }
  choose('salvage');
  content.append(element('p',error||'You can undo this order until a resident starts work.',error?'decision-warning':''));
  if(!error)footer.append(confirm);
  show();
}

export function reviewClearing(beds, clear, afterClose) {
  const {dialog,content,footer,show}=decision(beds===1?'Clear this crop?':`Clear ${beds} beds?`,beds===1?'Keep crop':'Keep crops',afterClose);
  content.append(element('p',`A resident removes the standing ${beds===1?'crop':'crops'}. Only recoverable residues will remain.`));
  const confirm=element('button',beds===1?'Clear crop':'Clear crops','destructive');
  confirm.onclick=()=>{clear();dialog.close();};
  footer.append(confirm);
  show();
}

export function reviewParking(s,key,quote,issue,commit,afterClose) {
  const {dialog,content,footer,show}=decision(PROJECTS[key].name, 'Cancel',afterClose);
  dialog.classList.add('parking-decision');
  content.append(element('p','Fixed site · Over the parked cars.'),element('p',s.mode==='sandbox'?'Free in sandbox':quoteText(quote)));
  if(issue)content.append(element('p',issue,'decision-warning'));
  if(!issue && !quote.error) {
    const confirm=element('button','Plan '+PROJECTS[key].name,'primary-action');
    confirm.onclick=()=>{commit();dialog.close();};
    footer.append(confirm);
  }
  show();
}

export function showPlacementQuote(card,name,quote,issue,sandbox,caution='') {
  card.hidden=false;
  card.classList.toggle('blocked',!!issue || !!quote.error);
  const lines=[element('strong',name)];
  if(issue || quote.error)lines.push(element('span',issue||quote.error,'decision-warning'));
  if(!quote.error && quote.levelling)lines.push(element('span',quote.levelling));
  if(!quote.error && (quote.cost || quote.total>0)) {
    if(quote.cost)lines.push(element('span',`Materials · ${brl(quote.cost)}`),
      element('span',`${quote.method} · ${brl(quote.freight)}`));
    lines.push(element('b',`Total · ${brl(quote.total)}`),
      element('span',`${brl(Math.max(0,quote.remaining))} left for building`));
  } else if(!quote.error)lines.push(element('span',sandbox?'Free in sandbox':'Materials in stock'));
  if(caution)lines.push(element('span',caution,'decision-warning'));
  card.replaceChildren(...lines);
}
