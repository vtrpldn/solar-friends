import {withThem} from './family-ui.js';
import {FOUNDERS,names} from '../residents/roster.js';
import {newcomers} from '../residents/newcomers.js';

// Alternate food, utilities, building, animal care, teaching and crafts.
const balanced=['joana','marina','rafael','rosa','gabriel','davi','camila','pedro',
  'teresa','mateus','helena','miguel','yara','antonio','beatriz'];
export function setupRoster(root){
  const count=root.querySelector('output'),size=root.querySelector('input');
  const list=root.querySelector('.candidates'),boxes=new Map();
  function selection(){
    return FOUNDERS.concat(balanced.filter(id=>boxes.get(id).checked));
  }
  function update(){
    const n=selection().length;
    count.textContent=n+' residents';
    size.value=n;
  }
  for(const id of balanced){
    const person=newcomers[id],label=document.createElement('label');
    label.innerHTML='<input type="checkbox"><img alt="" width="64" height="48"><span><strong></strong><br><small></small></span>';
    label.querySelector('strong').textContent=names[id];
    label.querySelector('small').textContent=person.role+' · '+person.origin+(withThem(null,id)?' · with '+withThem(null,id):'');
    label.title=person.letter;
    const input=label.querySelector('input');
    boxes.set(id,input);
    input.value=id;
    input.onchange=update;
    list.append(label);
  }
  root.addEventListener('toggle',async()=>{
    if(!root.open)return;
    const {illustrate}=await import('./ui-art.js');
    for(const [id,input] of boxes)illustrate(input.nextElementSibling,id);
  });
  size.oninput=()=>{
    const n=size.valueAsNumber-FOUNDERS.length;
    const chosen=balanced.filter(id=>boxes.get(id).checked);
    for(const id of chosen.slice(n))boxes.get(id).checked=false;
    for(const id of balanced)if(chosen.length<n&&!boxes.get(id).checked){
      chosen.push(id);
      boxes.get(id).checked=true;
    }
    update();
  };
  root.querySelector('button').onclick=()=>{
    balanced.forEach((id,i)=>boxes.get(id).checked=i<size.valueAsNumber-FOUNDERS.length);
    update();
  };
  return selection;
}
