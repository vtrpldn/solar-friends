// Hear each village sound alone, or a scene mixed by the same rules the game uses.
import {ambientBus,soundLevels,BEDS} from './soundscape.js';
import {SOUNDS,createVillageEar} from './village-sounds.js';
import {clickTone,whistleTones,VILLAGE_VOLUME} from './audio.js';
import {HOUR} from './weather.js';

const BED_CARDS={
  wind:['Wind',.05,'Always, stronger by day and much stronger in a storm'],
  storm:['Storm wind',.25,'A severe storm','wind'],
  rain:['Rain',.15,'It is raining. Heavier rain is louder'],
  downpour:['Downpour',.15,'More than 4 mm of rain an hour'],
  roof:['Rain on a roof',.12,'It is raining and a roofed building is near the camera'],
  shore:['Surf',.14,'The sea is near the camera'],
  simmer:['Pot on the stove',.1,'A resident is cooking'],
  fire:['Fire circle',.13,'A finished fire circle is near the camera'],
};
const $=id=>document.getElementById(id);
let ctx,master,effects,bus,stopScene,held;
async function start(){
  if(!ctx){
    ctx=new AudioContext();
    master=ctx.createDynamicsCompressor();master.connect(ctx.destination);
    effects=ctx.createGain();effects.gain.value=$('effects').value/100;effects.connect(master);
    bus=ambientBus(ctx,master,$('village').value/100);
  }
  if(ctx.state!=='running')await ctx.resume();
}
$('village').value=VILLAGE_VOLUME*100;
for(const id of ['village','effects']){
  const input=$(id),show=()=>{input.nextElementSibling.textContent=input.value;};
  show();
  input.oninput=()=>{
    show();if(!ctx)return;
    if(id==='village')bus.volume(input.value/100);else effects.gain.setTargetAtTime(input.value/100,ctx.currentTime,.04);
  };
}
function quiet(){
  stopScene?.();stopScene=null;held=null;
  bus?.set([]);
  document.querySelectorAll('[aria-pressed=true]').forEach(b=>b.setAttribute('aria-pressed',false));
}
function card(parent,name,cause,press,holds){
  const button=document.createElement('button'),title=document.createElement('b'),note=document.createElement('small');
  title.textContent=(holds?'':'▶ ')+name;note.textContent=cause;button.append(title,note);
  if(holds)button.setAttribute('aria-pressed',false);
  button.onclick=()=>start().then(()=>{
    if(!holds){press();return;}
    const again=held===button;quiet();
    if(again)return;
    held=button;button.setAttribute('aria-pressed',true);press();
  }).catch(error=>{$('status').textContent='Sound could not start: '+error.message;});
  parent.append(button);
}
function group(name,note){
  const section=document.createElement('section'),title=document.createElement('h2'),cards=document.createElement('div');
  title.textContent=name;cards.className='cards';section.append(title);
  if(note){const p=document.createElement('p');p.textContent=note;section.append(p);}
  section.append(cards);$('sounds').append(section);
  return cards;
}

// A scene is a village small enough to write down. Gestures repeat as they do in the game.
const DEFS={
  timber:{size:[1,1],work:100,materials:{wood:1}},stone:{size:[1,1],work:100,materials:{stone:1}},tiled:{size:[1,1],work:100,materials:{tiles:1}},
  hall:{size:[1,1],work:100,materials:{tiles:1}},circle:{size:[1,1],work:100,materials:{},asset:'fire-circle'},
  coop:{size:[1,1],work:100,materials:{},kind:'coop'},goats:{size:[1,1],work:100,materials:{},kind:'goat_pasture'},
};
const care=laid=>({feed:9,water:90,produced:laid,herd:1});
const SCENES=[
  ['Building site','Three residents: one on timber, one on stone, one sawing. A whistle now and then.',{hour:10,people:[['work','timber'],['work','stone'],['saw']],whistle:true}],
  ['Supper by the fire','Five people eating, one cooking, a fire circle.',{hour:18.6,people:[['eat'],['eat'],['eat'],['drink'],['eat'],['stir']],projects:['circle'],cook:true}],
  ['Farm at breakfast','Hens and goats, a songbird nesting nearby, one hen laying.',{hour:7,people:[['chop']],projects:['coop','goats'],visits:['nestbird','parakeet'],lays:true}],
  ['Hungry animals','The same pens with empty troughs.',{hour:11,projects:['coop','goats'],hungry:true}],
  ['Working in the rain','Steady rain on a tiled roof beside a building site, tree frogs calling.',{hour:15,people:[['work','timber'],['work','tiled']],projects:['hall'],rain:4,visits:['frog']}],
  ['Severe storm','Heavy rain, storm wind and thunder.',{hour:16,projects:['hall'],rain:22,storm:.95}],
];
function runScene({hour,people=[],projects=[],visits=[],rain=0,storm,cook,lays,hungry,whistle}){
  const base=((hour-9+24)%24)*HOUR,animals=hungry?{feed:0,water:0,produced:0,herd:1}:care(0);
  const s={time:base,landSeed:0,mode:'story',weather:{rainMmPerHour:rain},operations:cook?[{id:1,recipe:'cook',phase:'process',status:'Working'}]:[],
    projects:projects.map((key,i)=>({id:i+1,key,x:32+i*2,z:33,work:100,animalCare:['coop','goats'].includes(key)?{...animals}:undefined})),
    people:people.map(([action,site],i)=>({id:'r'+i,x:32+i,z:32,action:site?'build':action,job:site?100+i:null,operation:action==='stir'&&cook?1:null})),
    nature:{visits:visits.map((id,i)=>({id,x:36+i*4,z:28}))},
    storms:storm?{active:{start:0,end:Infinity,severity:storm}}:undefined};
  people.forEach(([,site],i)=>{if(site)s.projects.push({id:100+i,key:site,x:32+i,z:32,work:50});});
  const actors=people.map(([action],i)=>({visible:true,position:{x:(i-people.length/2)*3,z:0},rig:{motion:{action,time:i*.71}}}));
  const listen=createVillageEar(),place={x:0,z:0};
  let last=performance.now(),age=0,sung=0;
  const step=()=>{
    const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now;age+=dt;
    for(const a of actors)a.rig.motion.time+=dt;
    s.time=base+age;
    if(lays)s.projects[0].animalCare.produced=Math.floor((age+9)/14);
    bus.set(soundLevels(s,place,1,false,{cook:{kind:'kitchen'}},2,DEFS));
    for(const sound of listen({s,defs:DEFS,metres:2,actors,focus:place,right:{x:1,z:0},zoom:1,paused:false},dt))bus.play(sound);
    if(whistle&&age-sung>8){sung=age;bus.yield(.9);whistleTones(ctx,effects,Math.round(age));}
  };
  const timer=setInterval(step,33);
  stopScene=()=>clearInterval(timer);
}
for(const [name,cause,scene] of SCENES)card($('scenes'),name,cause,()=>runScene(scene),true);

for(const name of [...new Set(Object.values(SOUNDS).map(s=>s.group))]){
  const cards=group(name);
  let take=0;
  for(const [id,sound] of Object.entries(SOUNDS))if(sound.group===name)
    card(cards,sound.name,sound.cause,()=>bus.play({id,level:sound.level},take++%3));
  if(name==='Weather'||name==='Meals')for(const [id,[title,level,cause,bed=id]] of Object.entries(BED_CARDS))
    if((name==='Meals')===['simmer','fire'].includes(id))card(cards,title,cause,()=>bus.set(BEDS.map(b=>b===bed?level:0)),true);
}
const interface_=group('Already in the game','Unchanged. Use these to judge whether the new sounds sit at the right level.');
card(interface_,'Button click','Any button press',()=>clickTone(ctx,effects));
card(interface_,'Work whistle','Someone working near the camera',()=>{bus.yield(.9);whistleTones(ctx,effects,0);});
