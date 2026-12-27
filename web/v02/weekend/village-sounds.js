// What the village sounds like right now. Everything heard has a cause on the map: a blow lands when
// the resident's tool does, a hen calls because there is a hen, and birds sing only where the hourly
// survey has placed one. This module reads the village and never changes it.
import {daysOfCare,herdOf,raisingStage} from './animal-care.js';
import {calendar} from './weather.js';
import {stormNow} from './storms.js';

// level: how loud next to the camera, before the player's volume. reach: metres until it is lost.
// gap: the shortest pause between two of these anywhere, so a big crew or 16x stays a murmur.
export const SOUNDS={
  hammer:   {group:'Building',name:'Hammer on timber',level:.35,reach:38,gap:.12,cause:'A resident nails frames, walls or furniture'},
  stone:    {group:'Building',name:'Laying stone',level:.28,reach:34,gap:.14,cause:'A building site at its stone foundations'},
  earth:    {group:'Building',name:'Packing earth',level:.32,reach:30,gap:.14,cause:'A building site using earth or adobe'},
  tile:     {group:'Building',name:'Setting tiles',level:.26,reach:34,gap:.14,cause:'A building site at its roof'},
  shovel:   {group:'Building',name:'Digging',level:.24,reach:32,gap:.2,cause:'A resident levels the ground for a building'},
  saw:      {group:'Building',name:'Hand saw',level:.24,reach:38,gap:.15,cause:'A resident saws timber or planks'},
  axe:      {group:'Building',name:'Felling a tree',level:.36,reach:48,gap:.15,cause:'A resident cuts a tree'},
  split:    {group:'Building',name:'Splitting logs',level:.36,reach:42,gap:.2,cause:'A resident splits firewood'},
  ratchet:  {group:'Building',name:'Tightening a bolt',level:.15,reach:24,gap:.2,cause:'A resident repairs or installs equipment'},
  crate:    {group:'Building',name:'Setting down a load',level:.28,reach:28,gap:.12,cause:'A resident puts down supplies'},
  stir:     {group:'Meals',name:'Stirring the pot',level:.17,reach:24,gap:.25,cause:'A resident cooks a meal'},
  plate:    {group:'Meals',name:'Cutlery on a plate',level:.17,reach:22,gap:.12,cause:'A resident eats'},
  cup:      {group:'Meals',name:'Putting down a cup',level:.13,reach:18,gap:.2,cause:'A resident finishes a drink'},
  hen:      {group:'Animals',name:'Hens',level:.2,reach:38,gap:1.2,cause:'A coop by day, and much more often when feed or water has run out'},
  cackle:   {group:'Animals',name:'A hen has laid',level:.26,reach:46,gap:4,cause:'An egg is laid in the coop'},
  chicks:   {group:'Animals',name:'Chicks',level:.12,reach:22,gap:1.5,cause:'A coop with chicks that have hatched'},
  goat:     {group:'Animals',name:'Goats',level:.3,reach:50,gap:2.5,cause:'A goat pen by day, and much more often when feed or water has run out'},
  kid:      {group:'Animals',name:'Goat kid',level:.22,reach:40,gap:3,cause:'A goat pen with a kid still nursing'},
  songbird: {group:'Animals',name:'Sabiá',level:.17,reach:90,gap:3,cause:'A nesting songbird is visiting'},
  parrot:   {group:'Animals',name:'Macaw or parakeet',level:.17,reach:100,gap:4,cause:'Macaws or parakeets are flying over'},
  toucan:   {group:'Animals',name:'Toucan',level:.15,reach:100,gap:4,cause:'A toucan is visiting'},
  seriema:  {group:'Animals',name:'Seriema',level:.17,reach:140,gap:6,cause:'A seriema is visiting'},
  gull:     {group:'Animals',name:'Gull',level:.15,reach:90,gap:4,cause:'A gull is over the shore'},
  howler:   {group:'Animals',name:'Howler monkey',level:.2,reach:170,gap:8,cause:'Howler monkeys are visiting, at dawn or dusk'},
  owl:      {group:'Animals',name:'Burrowing owl',level:.14,reach:80,gap:4,cause:'A burrowing owl is visiting, at dawn or dusk'},
  frog:     {group:'Animals',name:'Tree frog',level:.13,reach:60,gap:1.4,cause:'Tree frogs are calling after rain'},
  thunder:  {group:'Weather',name:'Thunder',level:.6,reach:0,gap:9,cause:'A storm is over the village'},
};

// When each gesture lands, in seconds of the resident's own animation (site-motion.js, work-motion.js).
const GESTURES={
  hammer:['hammer',2.4,[.69,1.56]], split:['split',2.4,[1.62]], chop:['axe',1.55,[1.161]],
  saw:['saw',.9,[.05,.5]], tighten:['ratchet',1.157,[.2]], stir:['stir',1.62,[.4]],
  eat:['plate',4.61,[.53]], drink:['cup',4.74,[4.3]], build:['',3.3,[.57,1.48]],
};
export const metresAt=(cell,metres)=>(cell-32)*metres;
const falloff=(distance,reach)=>Math.max(0,1-distance/reach)**1.5;
const crossed=(from,to,at,period)=>Math.floor((to-at)/period)>Math.floor((from-at)/period);

// Builders use up materials from the ground upwards, so the site's progress says what is in their hands.
const COURSES=[['stone','stone'],['earth','earth'],['frames','hammer'],['wood','hammer'],['bamboo','hammer'],['walls','earth'],['planks','hammer'],['tiles','tile'],['roofing','hammer']];
export function buildingSound(project,def){
  if(project.digging>0)return 'shovel';
  if(project.removal)return 'hammer';
  const courses=COURSES.filter(([id])=>def?.materials?.[id]);
  if(!courses.length)return 'hammer';
  const done=Math.max(0,Math.min(.999,(project.work||0)/def.work));
  return courses[Math.floor(done*courses.length)][1];
}

// The pens whose animals are there to be heard.
const KINDS=new Set(['coop','goat_pasture']);
export function animalsOf(s,defs){
  const pens=[];
  for(const p of s.projects){
    const kind=defs[p.key]?.kind;
    if(!KINDS.has(kind)||p.removal||!p.animalCare||p.work<defs[p.key].work||!(p.animalHealth??100))continue;
    const stage=raisingStage(p,kind),[w,h]=defs[p.key].size;
    pens.push({id:p.id,kind,x:p.x+(w-1)/2,z:p.z+(h-1)/2,groups:herdOf(p),
      hungry:s.mode!=='sandbox'&&daysOfCare(p,kind)<=0,
      young:kind==='coop'?!!stage&&stage!=='unborn':stage==='nursing',
      laid:Math.floor(p.animalCare.produced+1e-9)});
  }
  return pens;
}

// scene: {s, defs, metres, actors, focus {x,z}, right {x,z}, zoom, paused}
export function createVillageEar(random=Math.random){
  let village,people=new Map(),laid=new Map(),since={},clock=0,pens=[],counted=-Infinity;
  const due=(id,gap)=>{
    if(clock-(since[id]??-Infinity)<gap)return false;
    since[id]=clock;return true;
  };
  return (scene,seconds)=>{
    const {s,defs,metres,actors,focus,right,zoom,paused}=scene,heard=[];
    clock+=seconds;
    if(s!==village){village=s;people=new Map();laid=new Map();counted=-Infinity;}
    if(paused||seconds<=0)return heard;
    const play=(id,x,z,strength=1,nearest=0)=>{
      const sound=SOUNDS[id],dx=x-focus.x,dz=z-focus.z,distance=Math.hypot(dx,dz);
      const level=sound.level*strength*falloff(distance,sound.reach)*Math.max(nearest,Math.min(1,zoom));
      if(level<.008||!due(id,sound.gap))return;
      heard.push({id,level,pan:Math.max(-.7,Math.min(.7,(dx*right.x+dz*right.z)/26)),far:distance/sound.reach});
    };

    s.people.forEach((r,i)=>{
      const actor=actors[i],motion=actor?.rig?.motion;
      const before=people.get(r.id);
      if(!actor?.visible||!motion||r.canoe){people.delete(r.id);return;}
      let action=motion.action;
      if(action==='sit'&&r.action==='meal')action='eat';
      if(action==='work'&&r.action==='build')action='build';
      const now={action,time:motion.time,last:before?.last??-Infinity};
      people.set(r.id,now);
      if(before?.action!==action||!(now.time>before.time))return;
      let id;
      if(action==='put-down')id=before.time<.5&&now.time>=.5&&'crate';
      else if(GESTURES[action]){
        const [name,period,hits]=GESTURES[action];
        if(hits.some(at=>crossed(before.time,now.time,at,period)))id=name||'build';
      }
      // At high speed the hands blur; one resident is still heard at a believable pace.
      if(!id||clock-now.last<.34)return;
      now.last=clock;
      if(id==='build'){
        const site=s.projects.find(p=>p.id===(r.removalJob??r.job));
        if(!site)return;
        id=buildingSound(site,defs[site.key]);
      }
      play(id,actor.position.x,actor.position.z);
    });

    const {hour}=calendar(s.time),chance=every=>random()<seconds/every;
    if(clock-counted>.5){counted=clock;pens=animalsOf(s,defs);} // walking every project each frame is waste
    for(const pen of pens){
      const x=metresAt(pen.x,metres),z=metresAt(pen.z,metres),laidBefore=laid.get(pen.id);
      laid.set(pen.id,pen.laid);
      if(pen.kind==='coop'&&laidBefore!==undefined&&pen.laid>laidBefore)play('cackle',x,z);
      if(hour<5.5||hour>=18.5)continue; // asleep on the perch
      const call=pen.kind==='coop'?'hen':'goat',often=pen.kind==='coop'?9:24;
      if(chance(pen.hungry?often/3.5:often/Math.sqrt(pen.groups)))play(call,x,z);
      if(pen.young&&chance(pen.kind==='coop'?5:15))play(pen.kind==='coop'?'chicks':'kid',x,z);
    }
    for(const visit of s.nature?.visits||[]){
      const call=CALLS[visit.id];
      if(call&&chance(call[1]))play(call[0],metresAt(visit.x,metres),metresAt(visit.z,metres),1,.5);
    }
    const storm=stormNow(s);
    if(storm?.severity>=.55&&chance(22)&&due('thunder',SOUNDS.thunder.gap))
      heard.push({id:'thunder',level:SOUNDS.thunder.level*(.35+.65*random())*storm.severity,pan:random()-.5,far:random()*.6});
    return heard;
  };
}
// Which survey visitors have a call, and the usual seconds between calls while one is about.
export const CALLS={nestbird:['songbird',13],macaw:['parrot',18],parakeet:['parrot',14],toucan:['toucan',24],
  seriema:['seriema',30],gull:['gull',16],howler:['howler',34],owl:['owl',16],frog:['frog',5]};
