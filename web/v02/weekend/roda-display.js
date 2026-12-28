// Small shared controls for the Neighbours notebook. Only display text is
// accepted here: residents, replies and the village's own promise are save data.
import {illustrate} from './ui-art.js';
import {names} from '../residents/roster.js';
import {brl} from './money.js';
import {amount} from './amounts.js';

export const nameOf = id => names[id] || (id === 'Player' ? 'You' : id === 'Automatic' ? 'automatic purchases' : id);
export const title = s => s.charAt(0).toUpperCase() + s.slice(1);
export const litres = n => amount(n,1)+' L';
export const dimension = (size,rotation=0) => (rotation%2?[...size].reverse():size).map(n=>n*2).join(' × ')+' m';
export const heading = (parent,text) => add(parent,'h4',text);
export const row = parent => add(parent,'div','','roda-actions');
export function add(parent,tag,text='',className=''){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(className)node.className=className;
 parent.append(node);
 return node;
}
export function portrait(parent,id){
 const img=add(parent,'img','','roda-face');
 img.width=56;img.height=48;img.title=nameOf(id);
 illustrate(img,id);
 return img;
}
export function voice(parent,id,who,words){
 const line=add(parent,'div','','roda-voice');
 if(id&&names[id])portrait(line,id);
 const copy=add(line,'div');
 add(copy,'strong',who);
 if(words)add(copy,'p',words);
 return line;
}
export function fold(parent,label,key){
 const d=add(parent,'details','','roda-fold');
 d.dataset.rodaFold=key;
 add(d,'summary',label);
 return d;
}
export function choice(parent,label,values,value){
 const wrap=add(parent,'label',label);
 const select=add(wrap,'select');
 for(const option of values){
  const [id,text]=Array.isArray(option)?option:[option,option];
  select.add(new Option(text,id));
 }
 // Imported agreements can contain a non-preset numeric threshold. Preserve
 // it when the founders change an unrelated rule.
 if(typeof value==='number'&&![...select.options].some(o=>o.value===String(value)))select.add(new Option(String(value),value));
 select.value=value;
 return select;
}
export function action(parent,name,fn,style=''){
 const b=add(parent,'button',name,style);
 b.type='button';b.onclick=fn;
 return b;
}
export function stats(parent,pairs){
 const group=add(parent,'dl','','roda-stats');
 for(const [label,value,note] of pairs){
  const item=add(group,'div');
  add(item,'dt',label);add(item,'dd',String(value));
  if(note)add(item,'dd',note,'roda-sub');
 }
 return group;
}

export function previousTerms(parent,p,inline=false){
 const terms=p.original;
 if(p.type!=='field'||!terms?.args?.[2])return;
 const [,,size,rotation,plan]=terms.args;
 const box=inline?add(parent,'div','','roda-prompt'):fold(parent,'What changed since revision '+terms.revision+'?','amendment-'+p.id);
 if(inline)add(box,'strong','Revision '+terms.revision+' · why it changed');
 add(box,'p','Original · '+dimension(size,rotation)+' · '+(plan.irrigation===false?'rain only':'irrigated')+' · '+(plan.rotation==='rest'?'one harvest':'recurring')+' · '+brl(terms.cap/100));
 for(const [id,text] of Object.entries(terms.replies||{})){
  if(text!=='yes')voice(box,id,nameOf(id),text);
 }
}
