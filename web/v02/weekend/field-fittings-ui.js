import {gate} from './commons.js';
import {FITTINGS,fitted,fittingsNeeded,madeHere,setFitting,wantsFitting} from './field-fittings.js';
import {farmAutoBuy} from './cultivation.js';
import {PROJECTS,materialText} from './simulation.js';

// One switch per fitting for the whole site. Residents do the beds in turn.
export function fittingsControl(s,p,changed){
  const root=document.createElement('section');
  root.className='farm-fittings';
  const title=document.createElement('h4');
  title.textContent='Fittings';
  root.append(title);
  const beds=p.cultivation.beds,need=fittingsNeeded(p);
  for(const [id,f] of Object.entries(FITTINGS)){
    const done=beds.filter(b=>fitted(b,id)).length,on=wantsFitting(p,id);
    const label=document.createElement('label'),box=document.createElement('input'),text=document.createElement('span');
    label.className='farm-check';
    box.type='checkbox';
    box.checked=on||done===beds.length;
    box.disabled=done===beds.length;
    if(box.disabled)box.dataset.disabledReason='Every bed here already has them.';
    box.onchange=()=>{
      if(box.checked&&gate(s,'fitting',[p.id,id],['land','spending'],'Fit '+f.name+' in field '+p.id)){
        box.checked=false;note.textContent='Review the fitting in Neighbours → Weekly roda.';return;
      }
      setFitting(p,id,box.checked);s.nextFoodCheck=0;box.blur();changed();};
    text.textContent=f.name+(done?' · '+done+' of '+beds.length+' beds':'');
    label.append(box,text);
    const note=document.createElement('p');
    note.className='farm-care-note';
    note.textContent=f.effect;
    if(on&&need[id]){
      const source=s.mode==='sandbox'?'':madeHere(id,s.projects,PROJECTS)?' Workshops here will make them.':
        farmAutoBuy(s,p)?' Residents will buy them as savings allow.':' Make or buy them, since this field does not buy its own supplies.';
      note.textContent+=' Needs '+materialText(id,need[id])+'.'+source;
    }
    root.append(label,note);
  }
  return root;
}
