import {ART_STYLES} from './painted-village.js';
import {shader} from './art-study-shader.js';

const proposals=[
  ['Bordado brasileiro','Warm thread colours, raised seams and delicate gold edging.'],
  ['Barro e terracota','Warm fired clay, burnished edges and cool glazed water.'],
  ['Botanical expedition','Sepia outlines and translucent leaf colours on ivory.'],
  ['Tropical modernism','Flat emerald, coral, gold and cobalt shapes with deep graphic shadows.'],
  ['Vitral tropical','Jewel-toned glass with dark lead seams around the village silhouettes.'],
  ['Serra pastel','Peach sunlight, lavender shadows and mint foliage in soft pastel.'],
  ['Cianotipia','A photographic negative in Prussian blue with luminous ivory outlines.'],
  ['Marchetaria','Fitted pieces of honey, walnut and rosewood with bevelled edges.'],
  ['Noite de São João','Indigo twilight and amber light spilling from the brightest surfaces.'],
  ['Fliperama neon','Electric cyan and hot pink trace the village like an arcade cabinet after dark.'],
  ['Vila de açúcar','Strawberry roofs, pistachio lawns and thick vanilla icing on every ridge.'],
  ['Samba gráfico','Black ink leaps off the page, leaving a trail of red and yellow prints.'],
  ['Mercúrio mágico','Pools of liquid chrome catch shifting bands of violet, lime and gold.'],
  ['Caleidoscópio','Six mirrored slices turn the farm into a flower of repeating rooftops.'],
];
const styles=[
  ...Object.entries(ART_STYLES).map(([key,name])=>({key,name})),
  ...proposals.map(([name,note],i)=>({name,note,edition:i+3})),
];
const get=selector=>document.querySelector(selector);
const dialog=get('dialog'),status=get('output'),retry=get('#retry');
let frame,timeout,current;
function show(index){
  current=(index+styles.length)%styles.length;
  const {canvas,name,note}=styles[current];
  const view=dialog.querySelector('canvas');
  view.width=canvas.width;
  view.height=canvas.height;
  view.getContext('2d').drawImage(canvas,0,0);
  get('#title').textContent=name;
  get('#caption').textContent=note?'Proposed · '+note:'Available in View & options → Art style';
  if(!dialog.open)dialog.showModal();
}
get('#prev').onclick=()=>show(current-1);
get('#next').onclick=()=>show(current+1);
get('#close').onclick=()=>dialog.close();
dialog.onkeydown=e=>{
  if(e.key==='ArrowLeft')show(current-1);
  if(e.key==='ArrowRight')show(current+1);
};
dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
for(const [i,style] of styles.entries()){
  const button=document.createElement('button');
  button.className='card'+(style.note?' new':'');
  const canvas=document.createElement('canvas');
  canvas.width=1200;
  canvas.height=800;
  const tag=document.createElement('span'),title=document.createElement('b');
  tag.textContent=String(i+1).padStart(2,'0')+'  /  '+(style.note?'Proposed':'In game');
  title.textContent=style.name;
  button.append(canvas,tag,title);
  button.onclick=()=>show(i);
  get('#grid').append(button);
  Object.assign(style,{button,canvas});
}

// Use a single paused, unsaved scale preview. Copy each pass synchronously
// before WebGL clears its drawing buffer, then release the entire renderer.
function render(){
  clearTimeout(timeout);
  frame?.remove();
  retry.hidden=true;
  status.textContent='Preparing scene…';
  for(const {button,canvas} of styles){
    button.disabled=true;
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  }
  const source=document.createElement('iframe');
  frame=source;
  source.width=1200;
  source.height=800;
  source.inert=true;
  source.title='Village renderer';
  let index=0;
  source.artStudy={
    shader,
    zoom:Number(get('#zoom').value),
    get style(){return styles[index].key||'study';},
    get edition(){return styles[index].edition;},
    capture(world){
      if(source!==frame)return true;
      const {canvas}=styles[index++];
      canvas.getContext('2d').drawImage(world,0,0,canvas.width,canvas.height);
      status.textContent='Rendering '+index+' / '+styles.length;
      if(index<styles.length)return false;
      clearTimeout(timeout);
      status.textContent=Object.keys(ART_STYLES).length+' in game · '+proposals.length+' proposed';
      styles.forEach(({button})=>button.disabled=false);
      source.remove();
      frame=null;
      return true;
    }
  };
  timeout=setTimeout(()=>{
    source.remove();
    frame=null;
    status.textContent='Scene could not render. Check WebGL and retry.';
    retry.hidden=false;
  },60000);
  source.src='./?scale-preview='+get('#scene').value+'&lighting-hour='+get('#hour').value;
  document.body.append(source);
}
get('#scene').onchange=get('#hour').onchange=get('#zoom').onchange=retry.onclick=render;
render();
