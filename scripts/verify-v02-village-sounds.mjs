import assert from 'node:assert/strict';
import {VOICES,BED_NAMES,voiceWave,bedWave,loudness,RATE,TAKE_COUNT} from '../web/v02/weekend/sound-voices.js';
import {SOUNDS,CALLS,buildingSound,createVillageEar} from '../web/v02/weekend/village-sounds.js';
import {soundLevels,BEDS} from '../web/v02/weekend/soundscape.js';
import {fauna} from '../web/v02/weekend/fauna.js';
import {HOUR} from '../web/v02/weekend/weather.js';
import {PROJECTS,PROCESSES,save} from '../web/v02/weekend/simulation.js';
import {village,advance} from './fixtures.mjs';

// The waves themselves: finite, unclipped, equally loud, and beds that loop without a click.
assert.deepEqual(Object.keys(SOUNDS).sort(),[...VOICES].sort());
for(const id of VOICES)for(let take=0;take<TAKE_COUNT;take++){
  const wave=voiceWave(id,take);
  assert(wave.every(v=>Math.abs(v)<=.951),id+' stays inside full scale');
  assert(loudness(wave)>.05&&loudness(wave)<=.1001,id+' is levelled');
  assert(Math.abs(wave.at(-1))<1e-6,id+' ends in silence');
}
assert.notDeepEqual(voiceWave('hammer',0),voiceWave('hammer',1),'blows differ');
assert.deepEqual(voiceWave('hammer',0),voiceWave('hammer',0));
for(const id of BED_NAMES){
  const wave=bedWave(id);
  let step=0;for(let i=1;i<wave.length;i++)step=Math.max(step,Math.abs(wave[i]-wave[i-1]));
  assert(Math.abs(wave[0]-wave.at(-1))<=step,id+' loops cleanly');
  assert(wave.length>=5*RATE);
}
for(const [id,[sound]] of Object.entries(CALLS))assert(fauna[id]&&SOUNDS[sound],id);

const defs={wall:{size:[1,1],work:100,materials:{stone:4,frames:2,tiles:3}},coop:PROJECTS.coop,goat_pasture:PROJECTS.goat_pasture};
assert.equal(buildingSound({work:0},defs.wall),'stone');
assert.equal(buildingSound({work:50},defs.wall),'hammer');
assert.equal(buildingSound({work:99},defs.wall),'tile');
assert.equal(buildingSound({work:0,digging:20},defs.wall),'shovel');

// Drive the ear by hand. `random` never fires a chance call unless asked to.
const actor=(action,x=0)=>({visible:true,position:{x,z:0},rig:{motion:{action,time:0}}});
function listen({s={},actors=[],seconds=10,rate=1,zoom=1,paused=false,random=()=>1,each}){
  const state={time:3*HOUR,mode:'story',projects:[],people:actors.map((_,i)=>({id:'r'+i,action:'produce'})),...s};
  const ear=createVillageEar(random),heard=[];
  for(let t=0;t<seconds;t+=.05){
    each?.(state,t);
    for(const a of actors)a.rig.motion.time+=paused?0:.05*rate;
    heard.push(...ear({s:state,defs,metres:2,actors,focus:{x:0,z:0},right:{x:1,z:0},zoom,paused},.05).map(e=>({...e,t})));
  }
  return heard;
}
const hammering=listen({actors:[actor('hammer')],seconds:24});
assert(hammering.length>=19&&hammering.length<=20,'two blows every 2.4 s of the gesture');
assert(hammering.every(e=>e.id==='hammer'));
assert.equal(listen({actors:[actor('hammer')],paused:true}).length,0);
assert.equal(listen({actors:[actor('walk'),actor('idle')]}).length,0,'no work, no sound');
const hidden=actor('hammer');hidden.visible=false;
assert.equal(listen({actors:[hidden]}).length,0);
assert.equal(listen({actors:[actor('hammer',60)]}).length,0,'out of earshot');
const level=(x,zoom)=>listen({actors:[actor('hammer',x)],zoom})[0].level;
assert(level(0,1)>level(15,1)&&level(0,1)>level(0,.5));
assert(listen({actors:[actor('hammer',12)]})[0].pan>0&&listen({actors:[actor('hammer',-12)]})[0].pan<0);
// A whole crew at 16x is a busy site, not a machine gun.
const rush=listen({actors:Array.from({length:12},(_,i)=>actor('hammer',i)),rate:16,seconds:10});
assert(rush.length<=10/SOUNDS.hammer.gap,'crew at 16x: '+rush.length);
const site={projects:[{id:7,key:'wall',x:32,z:32,work:99}],people:[{id:'r0',action:'build',job:7}]};
assert(listen({s:site,actors:[actor('work')]}).every(e=>e.id==='tile'));

const pen=(key,care={})=>({id:9,key,x:31,z:31,work:1e9,animalCare:{feed:9,water:99,produced:3,...care}});
const calls=(s,random)=>listen({s:{people:[],...s},random,seconds:600});
const steady=()=>{let n=1;return ()=>(n=n*48271%2147483647)/2147483647;};
const fed=calls({projects:[pen('coop')]},steady()).length,hungry=calls({projects:[pen('coop',{feed:0})]},steady()).length;
assert(fed>20&&hungry>fed*2,`fed ${fed}, hungry ${hungry}`);
assert.equal(calls({projects:[pen('coop')],time:13*HOUR},steady()).length,0,'hens sleep at night');
assert.equal(calls({projects:[{...pen('coop'),work:0}]},steady()).length,0,'an unfinished coop has no hens');
const laying=listen({s:{people:[],projects:[pen('coop')]},each:(s,t)=>{if(t>5)s.projects[0].animalCare.produced=4;}});
assert.deepEqual(laying.map(e=>e.id),['cackle']);
assert.equal(calls({nature:{visits:[]}},steady()).length,0,'no visitor, no song');
assert(calls({nature:{visits:[{id:'nestbird',x:32,z:32}]}},steady()).every(e=>e.id==='songbird'));
const thunder=severity=>calls({storms:{active:{start:0,end:1e9,severity}}},steady()).length;
assert(thunder(.9)>5&&thunder(.4)===0);

// Beds follow the weather and what stands near the camera.
const place={x:0,z:0},beds=(rain,extra={},paused=false)=>Object.fromEntries(soundLevels({time:0,people:[],operations:[],projects:[],weather:{rainMmPerHour:rain},...extra},place,1,paused,{},2,PROJECTS).map((v,i)=>[BEDS[i],v]));
assert.equal(beds(0).rain,0);
assert(beds(1).rain<beds(10).rain&&beds(2).downpour===0&&beds(15).downpour>0);
const hall={projects:[{key:'community-hall',x:30,z:30,work:1e9}]},fire={projects:[{key:'fire-circle',x:32,z:32,work:1e9}]};
assert(beds(5,hall).roof>0&&beds(0,hall).roof===0&&beds(5).roof===0);
assert(beds(0,fire).fire>0&&beds(0,fire,true).fire===0);

// Listening never touches the village.
{
  const {s}=village(),ear=createVillageEar(()=>0);
  advance(s,200);
  const before=save(s),actors=s.people.map(()=>actor('hammer'));
  for(let i=0;i<40;i++){
    for(const a of actors)a.rig.motion.time+=.1;
    ear({s,defs:PROJECTS,metres:2,actors,focus:place,right:{x:1,z:0},zoom:1,paused:false},.1);
    soundLevels(s,place,1,false,PROCESSES,2,PROJECTS);
  }
  assert.equal(save(s),before);
}
console.log('PASS levelled waves, gestures in time, earshot, 16x crews, pens, visitors, storms, weather beds and an untouched village.');
